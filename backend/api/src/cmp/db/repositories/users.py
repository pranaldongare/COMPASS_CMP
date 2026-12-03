"""auth_user and person_type_history.

No business logic here. The repository knows how to fetch and store rows; whether
a person *may* have their role changed is a question for the service.

Every read that a scoped caller can reach takes the scope as a WHERE predicate,
not as a filter applied afterwards.
"""

from __future__ import annotations

from typing import Any

from cmp.core.offices import OFFICE_ID
from cmp.core.pagination import PageRequest, build_page
from cmp.db.sql import Conn, Row, execute, fetch_all, fetch_one, keyset_clause, require_one
from cmp.infrastructure.dkms import seal
from cmp.infrastructure.dkms.blind import index_of, ngrams_of, search_ngrams
from cmp.validation import normalise_mobile

# The columns any caller may see. `password_hash` is not among them and must
# never be added: a SELECT * here is one refactor away from a response body.
PUBLIC_COLUMNS = """
  -- The row's own number, shown to people as the Person ID and carried to the
  -- Data Collection Tool (2026-11-12). Read-only: routes name an account by uuid.
  u.id AS person_no,
  u.uuid, u.username, u.full_name, u.email, u.mobile, u.organization_id,
  u.role, u.person_type, u.status, u.dob, u.mobile_verified_at, u.email_verified_at,
  u.secondary_email, u.secondary_email_verified_at,
  -- Derived in SQL rather than in Python, because more than one caller asks and
  -- the answer changes on a birthday without the row being written to. A date
  -- of birth decides where held (minor_until, the one date about a birth that
  -- stays in the clear); else the person's confirmation of being 18 or over
  -- (0078); else NULL, which is not the same as adult.
  cmp_person_is_minor(u.minor_until, u.adult_confirmed_at) AS is_minor,
  u.adult_confirmed_at,
  -- The blind indexes of the sealed contacts. Keyed hashes, not personal data;
  -- here so a row can be matched against a contact without opening anything.
  u.email_hash, u.mobile_hash, u.secondary_email_hash,
  -- The office the account works in (ADR 0032); NULL across both. Lookups
  -- rather than a join, because these columns also follow RETURNING.
  (SELECT o.office_uuid FROM office o WHERE o.office_id = u.office_id) AS office_uuid,
  (SELECT o.office_code FROM office o WHERE o.office_id = u.office_id) AS office_code,
  (SELECT o.name FROM office o WHERE o.office_id = u.office_id) AS office_name,
  u.created_at, u.updated_at
"""


def contact_indexes(contact: str) -> tuple[str | None, str | None]:
    """The index a contact would have as an email and as a mobile.

    A contact is one or the other, decided the way the platform decides it
    everywhere: an @ makes it an address. The other index is None, so a query
    comparing both columns matches only the one that applies.
    """
    if "@" in contact:
        return index_of("email", contact), None
    return None, index_of("mobile", contact)


async def by_uuid(conn: Conn, user_uuid: str) -> Row | None:
    return await fetch_one(
        conn, f"SELECT u.id, {PUBLIC_COLUMNS} FROM auth_user u WHERE u.uuid = %s", (user_uuid,)
    )


async def require_by_uuid(conn: Conn, user_uuid: str) -> Row:
    return await require_one(
        conn,
        f"SELECT u.id, {PUBLIC_COLUMNS} FROM auth_user u WHERE u.uuid = %s",
        (user_uuid,),
        entity="User",
    )


async def by_id(conn: Conn, user_id: int) -> Row | None:
    return await fetch_one(
        conn, f"SELECT u.id, {PUBLIC_COLUMNS} FROM auth_user u WHERE u.id = %s", (user_id,)
    )


async def is_minor(conn: Conn, user_id: int) -> bool | None:
    """Section 9's answer for an account: True, False, or None for unknown."""
    row = await fetch_one(
        conn,
        "SELECT cmp_person_is_minor(minor_until, adult_confirmed_at) AS is_minor "
        "FROM auth_user WHERE id = %s",
        (user_id,),
    )
    return row["is_minor"] if row else None


async def would_be_minor(conn: Conn, dob: str) -> bool:
    """Whether a date of birth makes a child today - by the database's test, not
    Python's, so it cannot disagree with `is_minor` on the day the row is written."""
    row = await fetch_one(
        conn, "SELECT cmp_is_minor((%s::date + INTERVAL '18 years')::date) AS is_minor", (dob,)
    )
    return bool(row and row["is_minor"])


async def confirm_adult(conn: Conn, user_id: int) -> bool:
    """Record that the person confirmed they are 18 or over (0078). The first
    confirmation stands; True when this one was the first."""
    row = await fetch_one(
        conn,
        """UPDATE auth_user SET adult_confirmed_at = now()
            WHERE id = %s AND adult_confirmed_at IS NULL
        RETURNING adult_confirmed_at""",
        (user_id,),
    )
    return row is not None


async def credentials_by_login(conn: Conn, login: str) -> Row | None:
    """Fetch the hash for a sign-in attempt.

    Matched through the blind index of what was typed, as an email and as a
    username, so case and spacing do not matter - the index is computed on the
    normalised form. The stored columns are sealed and never compared.
    """
    return await fetch_one(
        conn,
        """
        SELECT u.id, u.uuid, u.email, u.username, u.full_name, u.role, u.status,
               u.password_hash,
               (SELECT o.office_code FROM office o WHERE o.office_id = u.office_id) AS office_code
        FROM auth_user u
        WHERE u.email_hash = %s OR u.username_hash = %s
        """,
        (index_of("email", login), index_of("username", login)),
    )


async def credentials_by_id(conn: Conn, user_id: int) -> Row | None:
    """The hash for a signed-in person changing their own password.

    By id, because the row's email is sealed and cannot be looked up by; the
    person is already known.
    """
    return await fetch_one(
        conn,
        "SELECT u.id, u.uuid, u.role, u.status, u.password_hash FROM auth_user u WHERE u.id = %s",
        (user_id,),
    )


async def by_email(conn: Conn, email: str) -> Row | None:
    return await fetch_one(
        conn,
        f"SELECT u.id, {PUBLIC_COLUMNS} FROM auth_user u WHERE u.email_hash = %s",
        (index_of("email", email),),
    )


async def by_employee_id(conn: Conn, employee_id: str) -> Row | None:
    """The account carrying this employee ID, by its keyed hash (ADR 0034).

    Only ever called with an ID the organisation's identity provider signed:
    an employee ID is never a way to find a person in the open.
    """
    return await fetch_one(
        conn,
        f"SELECT u.id, {PUBLIC_COLUMNS} FROM auth_user u WHERE u.organization_id_hash = %s",
        (index_of("text", employee_id.strip()),),
    )


async def by_contact(conn: Conn, contact: str) -> Row | None:
    """Resolve a person by a contact they know: email, mobile, or a second
    email once a code sent to it has come back.

    The second address counts only when confirmed. Until then it is a claim
    somebody typed, and a claim must not be a way in - the address might be
    somebody else's, mistyped, or simply unreachable.

    Compared through the blind indexes, which are computed on the normalised
    form - so spacing and case in what was typed do not matter, and the sealed
    columns themselves are never read.
    """
    email_hash, mobile_hash = contact_indexes(contact)
    return await fetch_one(
        conn,
        f"""
        SELECT u.id, {PUBLIC_COLUMNS} FROM auth_user u
        WHERE (%s::text IS NOT NULL AND u.email_hash = %s)
           OR (%s::text IS NOT NULL AND u.mobile_hash = %s)
           OR (%s::text IS NOT NULL AND u.secondary_email_hash = %s
               AND u.secondary_email_verified_at IS NOT NULL)
        """,
        (email_hash, email_hash, mobile_hash, mobile_hash, email_hash, email_hash),
    )


async def ids_on_contact(conn: Conn, contact: str) -> list[int]:
    """Every account a contact is on, whatever its role or status: as its
    email, its mobile, or its second email, proved or not.

    Never a way in, as `by_contact` is. It answers a question that must not
    miss the person behind a contact, such as whether a legal hold covers
    them, where a claim nobody proved is reason enough to stop.
    """
    email_hash, mobile_hash = contact_indexes(contact)
    rows = await fetch_all(
        conn,
        """
        SELECT u.id FROM auth_user u
        WHERE (%s::text IS NOT NULL AND (u.email_hash = %s OR u.secondary_email_hash = %s))
           OR (%s::text IS NOT NULL AND u.mobile_hash = %s)
        ORDER BY u.id
        """,
        (email_hash, email_hash, email_hash, mobile_hash, mobile_hash),
    )
    return [int(r["id"]) for r in rows]


def medium_of(user: Row, contact: str) -> str | None:
    """Which of this row's own contacts the given one is, or None if it is not
    one of them. Compared by blind index, so spacing and case do not matter and
    the sealed value is never opened."""
    email_hash, mobile_hash = contact_indexes(contact)
    if mobile_hash and user.get("mobile_hash") == mobile_hash:
        return "mobile"
    if email_hash and user.get("email_hash") == email_hash:
        return "email"
    if email_hash and user.get("secondary_email_hash") == email_hash:
        return "secondary_email"
    return None


def unverified_mediums(user: Row) -> list[str]:
    """The contacts on the account that no code has yet come back from."""
    return [
        medium
        for medium, contact, verified_at in (
            ("mobile", user.get("mobile"), user.get("mobile_verified_at")),
            ("email", user.get("email"), user.get("email_verified_at")),
        )
        if contact and not verified_at
    ]


async def mark_contact_verified(conn: Conn, user_id: int, medium: str) -> Row:
    """A code sent to this medium came back. The first time stands."""
    column = {
        "mobile": "mobile_verified_at",
        "email": "email_verified_at",
        "secondary_email": "secondary_email_verified_at",
    }[medium]
    row = await fetch_one(
        conn,
        f"""
        UPDATE auth_user u SET {column} = coalesce({column}, now())
         WHERE u.id = %s
        RETURNING u.id, {PUBLIC_COLUMNS}
        """,
        (user_id,),
    )
    assert row is not None
    return row


async def create(
    conn: Conn,
    *,
    full_name: str,
    email: str | None,
    role: str,
    username: str | None = None,
    mobile: str | None = None,
    organization_id: str | None = None,
    person_type: str | None = None,
    status: str = "pending",
    password_hash: str | None = None,
    registered_via_link_id: int | None = None,
    #: The office code of a role that works in one (ADR 0032); the database
    #: refuses an office for any other role, and its absence for these.
    office: str | None = None,
    #: Section 9 makes this load-bearing for a data subject: it decides whether
    #: the account is a child's. Optional here because a consent link does not
    #: ask, and an assumed date would be worse than an absent one.
    dob: str | None = None,
    #: The person confirmed they are 18 or over (0078): stamped now.
    adult_confirmed: bool = False,
) -> Row:
    # Every personal column goes in sealed. The ones the platform finds rows by
    # - email, mobile, username, the employee id - also get their blind index,
    # computed on the normalised form, which is what every lookup compares.
    # The name additionally gets its hashed runs, which is what a search by
    # part of a name compares; both are taken from the plaintext, here, the
    # one place it exists on the way in.
    mobile_n = normalise_mobile(mobile) if mobile else None
    email_n = email.strip().lower() if email else None
    sealed = await seal(
        "auth_user",
        {
            "full_name": full_name,
            "organization_id": organization_id,
            "email": email_n,
            "mobile": mobile_n,
            "username": username,
            "dob": dob,
        },
    )
    row = await fetch_one(
        conn,
        """
        INSERT INTO auth_user (username, full_name, email, mobile, organization_id,
                               role, person_type, status, password_hash,
                               registered_via_link_id, dob, minor_until, adult_confirmed_at,
                               email_hash, mobile_hash, username_hash, organization_id_hash,
                               full_name_ngrams, office_id)
        VALUES (%s, %s, %s, %s, %s, %s::user_role, %s::person_type, %s::user_status, %s, %s,
                %s, %s::date + INTERVAL '18 years', CASE WHEN %s THEN now() END,
                %s, %s, %s, %s, %s, """
        + OFFICE_ID
        + """)
        RETURNING id, uuid, username, full_name, email, mobile, organization_id,
                  role, person_type, status, dob,
                  cmp_person_is_minor(minor_until, adult_confirmed_at) AS is_minor,
                  adult_confirmed_at,
                  email_hash, mobile_hash, secondary_email_hash,
                  (SELECT o.office_uuid FROM office o WHERE o.office_id = auth_user.office_id)
                    AS office_uuid,
                  (SELECT o.office_code FROM office o WHERE o.office_id = auth_user.office_id)
                    AS office_code,
                  (SELECT o.name FROM office o WHERE o.office_id = auth_user.office_id)
                    AS office_name,
                  created_at, updated_at
        """,
        (
            sealed["username"],
            sealed["full_name"],
            sealed["email"],
            sealed["mobile"],
            sealed["organization_id"],
            role,
            person_type,
            status,
            password_hash,
            registered_via_link_id,
            sealed["dob"],
            dob,
            adult_confirmed,
            index_of("email", email_n),
            index_of("mobile", mobile_n),
            index_of("username", username),
            index_of("text", organization_id),
            ngrams_of(full_name),
            office,
        ),
    )
    assert row is not None
    return row


async def update_profile(
    conn: Conn,
    user_id: int,
    *,
    full_name: str | None = None,
    mobile: str | None = None,
    organization_id: str | None = None,
    dob: str | None = None,
) -> Row:
    """Partial update. COALESCE keeps an omitted field unchanged rather than nulling it.

    A mobile that changes is unconfirmed until a code sent to the new number
    comes back - the old confirmation was of the old number. Every SET reads
    the row as it was, so `%s = mobile` compares with the previous value.
    """
    new_mobile = normalise_mobile(mobile) if mobile else None
    new_mobile_idx = index_of("mobile", new_mobile)
    sealed = await seal(
        "auth_user",
        {
            "full_name": full_name,
            "organization_id": organization_id,
            "mobile": new_mobile,
            "dob": dob,
        },
    )
    row = await fetch_one(
        conn,
        """
        UPDATE auth_user
           SET full_name          = COALESCE(%s, full_name),
               full_name_ngrams   = COALESCE(%s, full_name_ngrams),
               mobile             = COALESCE(%s, mobile),
               mobile_hash         = COALESCE(%s, mobile_hash),
               -- A changed number is unconfirmed; the comparison is on the
               -- index, because the sealed value differs on every write.
               mobile_verified_at = CASE WHEN %s::text IS NULL OR %s::text = mobile_hash
                                         THEN mobile_verified_at ELSE NULL END,
               organization_id    = COALESCE(%s, organization_id),
               organization_id_hash = COALESCE(%s, organization_id_hash),
               dob                = COALESCE(%s, dob),
               minor_until        = COALESCE(%s::date + INTERVAL '18 years', minor_until)
         WHERE id = %s
        RETURNING id, uuid, username, full_name, email, mobile, organization_id,
                  role, person_type, status, dob,
                  cmp_person_is_minor(minor_until, adult_confirmed_at) AS is_minor,
                  adult_confirmed_at,
                  mobile_verified_at, email_verified_at,
                  secondary_email, secondary_email_verified_at,
                  email_hash, mobile_hash, secondary_email_hash,
                  created_at, updated_at
        """,
        (
            sealed["full_name"],
            ngrams_of(full_name) if full_name else None,
            sealed["mobile"],
            new_mobile_idx,
            new_mobile_idx,
            new_mobile_idx,
            sealed["organization_id"],
            index_of("text", organization_id),
            sealed["dob"],
            dob,
            user_id,
        ),
    )
    assert row is not None
    return row


async def set_secondary_email(conn: Conn, user_id: int, email: str | None) -> Row:
    """Set, replace or clear the second address.

    A *changed* address is unconfirmed: a code has to come back from the new one
    before it signs anyone in. An address re-saved unchanged keeps the
    confirmation it already earned, the way a re-saved mobile does - otherwise
    pressing save on a row she had already proved would quietly take away a way
    of signing in. "Unchanged" is decided on the blind index, since the sealed
    value differs on every write.
    """
    email_n = email.strip().lower() if email else None
    idx = index_of("email", email_n)
    sealed = await seal("auth_user", {"secondary_email": email_n})
    row = await fetch_one(
        conn,
        f"""
        UPDATE auth_user u
           SET secondary_email_verified_at =
                 CASE WHEN %s::text IS NOT NULL AND %s::text = u.secondary_email_hash
                      THEN u.secondary_email_verified_at ELSE NULL END,
               secondary_email = %s,
               secondary_email_hash = %s
         WHERE u.id = %s
        RETURNING u.id, {PUBLIC_COLUMNS}
        """,
        (idx, idx, sealed["secondary_email"], idx, user_id),
    )
    assert row is not None
    return row


async def set_role(conn: Conn, user_id: int, role: str, *, office: str | None = None) -> Row:
    """The role and the office together, in one statement: the database holds
    the two to each other (`auth_user_office_by_role`), so a role that works in
    an office arrives with it and any other role clears it."""
    row = await fetch_one(
        conn,
        f"""
        UPDATE auth_user SET role = %s::user_role, office_id = {OFFICE_ID} WHERE id = %s
        RETURNING id, uuid, full_name, email, role, status
        """,
        (role, office, user_id),
    )
    assert row is not None
    return row


async def set_status(conn: Conn, user_id: int, status: str) -> Row:
    row = await fetch_one(
        conn,
        """
        UPDATE auth_user SET status = %s::user_status WHERE id = %s
        RETURNING id, uuid, full_name, email, role, status
        """,
        (status, user_id),
    )
    assert row is not None
    return row


async def set_password(conn: Conn, user_id: int, password_hash: str) -> None:
    await execute(
        conn, "UPDATE auth_user SET password_hash = %s WHERE id = %s", (password_hash, user_id)
    )


async def clear_password(conn: Conn, user_id: int) -> None:
    """No password at all, which is what a data principal has. Not a random one:
    a random hash is a credential that exists, and this is a row that must
    never again answer the console's sign-in form."""
    await execute(conn, "UPDATE auth_user SET password_hash = NULL WHERE id = %s", (user_id,))


async def set_person_type(conn: Conn, user_id: int, person_type: str) -> Row:
    row = await fetch_one(
        conn,
        """
        UPDATE auth_user SET person_type = %s::person_type WHERE id = %s
        RETURNING id, uuid, full_name, person_type
        """,
        (person_type, user_id),
    )
    assert row is not None
    return row


# ------------------------------------------------------------------ listing
LIST_SORTS = ("created_at", "full_name", "email", "role", "status")


async def list_users(
    conn: Conn,
    req: PageRequest,
    *,
    role: str | None = None,
    status: str | None = None,
    person_type: str | None = None,
    q: str | None = None,
    person: str | None = None,
) -> tuple[list[Row], str | None, int]:
    where = ["1 = 1"]
    params: list[Any] = []

    if person:
        # One account by its uuid: where a link names a person - a requester
        # on a rights request - it opens that person, not the register.
        where.append("u.uuid = %s")
        params.append(person)

    if role:
        where.append("u.role = %s::user_role")
        params.append(role)
    if status:
        where.append("u.status = %s::user_status")
        params.append(status)
    if person_type:
        where.append("u.person_type = %s::person_type")
        params.append(person_type)
    if q:
        # Two searches, because the columns are sealed and a substring of
        # ciphertext matches nothing.
        #
        # A *contact* is matched whole, through its hash: an address, a
        # number, a username, an employee id, as the person would paste it.
        #
        # A *name* is matched by part of it, through the hashed runs beside
        # it: `@>` asks for a row whose set contains every run of the term,
        # which is "shu" appearing somewhere in the name. Those are
        # candidates, not certainty - a row holding the runs of "ana" could
        # be "banana" - which for a search box is what is wanted.
        email_hash, mobile_hash = contact_indexes(q.strip())
        runs = search_ngrams(q)
        clauses = [
            "u.email_hash = %s",
            "u.secondary_email_hash = %s",
            "u.mobile_hash = %s",
            "u.username_hash = %s",
            "u.organization_id_hash = %s",
        ]
        params.extend(
            [email_hash, email_hash, mobile_hash, index_of("username", q), index_of("text", q)]
        )
        if runs:
            clauses.append("u.full_name_ngrams @> %s")
            params.append(runs)
        where.append("(" + " OR ".join(clauses) + ")")

    clause = " AND ".join(where)
    keyset, keyset_params = keyset_clause(req, alias="u", id_column="id")

    rows = await fetch_all(
        conn,
        f"SELECT u.id AS _row_id, {PUBLIC_COLUMNS} FROM auth_user u WHERE {clause}{keyset}",
        [*params, *keyset_params],
    )
    total = await fetch_one(conn, f"SELECT count(*) AS n FROM auth_user u WHERE {clause}", params)
    items, next_cursor = build_page(rows, req)
    return items, next_cursor, int((total or {}).get("n", 0))


# --------------------------------------------------------- person type history
async def record_person_type_change(
    conn: Conn,
    *,
    user_id: int,
    from_type: str | None,
    to_type: str,
    reason: str | None,
    changed_by: int,
) -> Row:
    sealed = await seal("person_type_history", {"reason": reason})
    row = await fetch_one(
        conn,
        """
        INSERT INTO person_type_history (auth_user_id, from_type, to_type, reason, changed_by)
        VALUES (%s, %s::person_type, %s::person_type, %s, %s)
        RETURNING history_uuid, from_type, to_type, reason, changed_at
        """,
        (user_id, from_type, to_type, sealed["reason"], changed_by),
    )
    assert row is not None
    return row


async def person_type_history(conn: Conn, user_id: int) -> list[Row]:
    return await fetch_all(
        conn,
        """
        SELECT h.history_uuid, h.from_type, h.to_type, h.reason, h.changed_at,
               a.uuid AS changed_by_uuid, a.full_name AS changed_by_name
        FROM person_type_history h
        JOIN auth_user a ON a.id = h.changed_by
        WHERE h.auth_user_id = %s
        ORDER BY h.changed_at DESC
        """,
        (user_id,),
    )


async def count_by_role(conn: Conn) -> dict[str, int]:
    rows = await fetch_all(
        conn, "SELECT role::text AS role, count(*) AS n FROM auth_user GROUP BY role"
    )
    return {r["role"]: int(r["n"]) for r in rows}


async def count_by_status(conn: Conn) -> dict[str, int]:
    rows = await fetch_all(
        conn, "SELECT status::text AS status, count(*) AS n FROM auth_user GROUP BY status"
    )
    return {r["status"]: int(r["n"]) for r in rows}


async def collection_owners(conn: Conn, *, processor_uuid: str | None = None) -> list[Row]:
    """Active people who can be accountable for a data source.

    Deliberately its own query rather than a filter on the register. A DCO Admin
    routing a project, or an R&D owner naming an RCO, has to pick a person and
    has no business reading the account register - so this returns the minimum
    that makes the choice possible: who they are, enough to tell two people with
    the same name apart, and which kind of owner they are. No status, no person
    type, no organisation id, no contact history.

    The role comes back because it constrains the choice rather than merely
    describing it: an RCO is accountable for collection the R&D team does itself
    and a DCO for a third party's, so the caller filters by which the source is.
    """
    # `processor_uuid`: only those who collect for it (0050) - the people a
    # source of that processor can be handed to.
    where, params = "", []
    if processor_uuid:
        where = """AND u.id IN (SELECT cop.user_id FROM collection_owner_processor cop
                                  JOIN processor p ON p.processor_id = cop.processor_id
                                 WHERE p.processor_uuid = %s)"""
        params = [processor_uuid]
    return await fetch_all(
        conn,
        f"""SELECT u.uuid, u.full_name, u.email, u.role
           FROM auth_user u
           WHERE u.role IN ('dco', 'rco') AND u.status = 'active' {where}
           -- Not by name: it is sealed, and would sort the ciphertext. The
           -- console puts the opened names in order.
           ORDER BY u.role, u.id""",
        params,
    )


async def staff_directory(conn: Conn, *, role: str | None = None) -> list[Row]:
    """Active members of staff, for naming one as a processor's respondent.

    The minimum that makes the choice possible: who they are, enough to tell
    two people with the same name apart, and their role. Offered only to the
    roles that manage the registry. `role` narrows it to one role.
    """
    return await fetch_all(
        conn,
        """SELECT u.uuid, u.full_name, u.email, u.role
           FROM auth_user u
           -- A breach-only login is nobody's respondent (S3-09, BD-19).
           WHERE u.role NOT IN ('data_subject', 'breach_holder') AND u.status = 'active'
             AND (%(role)s::text IS NULL OR u.role::text = %(role)s)
           -- Not by name: it is sealed. The console sorts the opened names.
           ORDER BY u.id""",
        {"role": role},
    )


async def officer_emails(conn: Conn, office: str | None) -> list[str]:
    """Where to tell an office something: every active officer of it - the
    DPO for `rnd`, the Legal PoC for `hr` - or of both, for `None` (a request
    in the shared intake, ADR 0032)."""
    from cmp.core.permissions import OFFICER_OF

    pairs = [(code, role) for code, role in OFFICER_OF.items() if office in (None, code)]
    if not pairs:
        return []
    clause = " OR ".join("(o.office_code = %s AND u.role = %s::user_role)" for _ in pairs)
    rows = await fetch_all(
        conn,
        f"""SELECT u.email FROM auth_user u JOIN office o ON o.office_id = u.office_id
             WHERE u.status = 'active' AND ({clause})
             ORDER BY u.id""",
        [v for pair in pairs for v in pair],
    )
    return [str(r["email"]) for r in rows if r.get("email")]


async def active_emails_for_role(conn: Conn, role: str) -> list[str]:
    """Where to tell a role something: every active account holding it."""
    rows = await fetch_all(
        conn,
        "SELECT u.email FROM auth_user u WHERE u.role = %s::user_role AND u.status = 'active'",
        (role,),
    )
    return [str(r["email"]) for r in rows if r.get("email")]

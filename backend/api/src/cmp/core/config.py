"""Centralised, validated configuration.

Every setting is read once at import time and validated by pydantic. A malformed
environment fails the process at startup rather than at the first request that
happens to touch the bad value.
"""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import quote

from pydantic import AliasChoices, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

from cmp.core.permissions import Role

Environment = Literal["local", "test", "staging", "production"]


#: `<repository>/.env`. Absent in a container, where the environment is set
#: directly; a missing file is skipped.
_REPOSITORY_ENV = Path(__file__).resolve().parents[5] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        # The repository's own `.env` first - the one place the machine's
        # address is written (APP_BASE_URL), read by the API and both
        # frontends - then this service's, which wins where both set a value.
        env_file=(str(_REPOSITORY_ENV), ".env"),
        env_file_encoding="utf-8",
        env_nested_delimiter="__",
        extra="forbid",  # an unknown env var is a typo, not a feature
        case_sensitive=False,
    )

    # ---------------------------------------------------------------- service
    environment: Environment = "local"
    service_name: str = "cmp-api"
    version: str = "0.1.0"
    debug: bool = False
    root_path: str = ""

    # ---------------------------------------------------------------- database
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    postgres_db: str = "cmp"
    postgres_user: str = "cmp"
    postgres_password: SecretStr = SecretStr("cmp")
    #: POSTGRES_HOSTS: every server of a primary and its replicas, as
    #: `host:port,host:port`. Set, it replaces POSTGRES_HOST/PORT: writes go to
    #: whichever server accepts them (`target_session_attrs=read-write`), so
    #: the replica your failover tool promotes is used without a restart.
    postgres_hosts: Annotated[tuple[str, ...], NoDecode] = ()
    #: DB_READ_ONLY_FALLBACK: while no server accepts writes, read from a
    #: replica and refuse every change with a clear "read-only" error, rather
    #: than refusing everything. Needs POSTGRES_HOSTS.
    db_read_only_fallback: bool = True
    #: How often, while read-only, to look again for a server that accepts writes.
    db_failover_check_s: float = 5.0
    #: How long one server has to answer before the next is tried.
    db_connect_timeout_s: int = 3
    db_pool_min_size: int = 2
    db_pool_max_size: int = 10
    db_pool_timeout_s: float = 10.0
    db_statement_timeout_ms: int = 15_000
    db_lock_timeout_ms: int = 5_000

    # ---------------------------------------------------------------- redis
    redis_url: str = "redis://localhost:6379/0"
    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"

    # ---------------------------------------------------------------- security
    secret_key: SecretStr = SecretStr("dev-only-change-me-dev-only-change-me-32")
    session_ttl_s: int = 60 * 60 * 8  # absolute session lifetime
    session_idle_timeout_s: int = 60 * 30  # sliding idle timeout
    cookie_name: str = "cmp_session"
    csrf_cookie_name: str = "cmp_csrf"
    csrf_header_name: str = "X-CSRF-Token"
    cookie_secure: bool = True
    cookie_domain: str | None = None
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"

    # Account protection — R-AUT-03
    login_max_attempts: int = 5
    login_lockout_window_s: int = 60 * 30
    login_lockout_duration_s: int = 60 * 30
    #: Failed attempts one address may make, across every account, at staff
    #: sign-in, code sign-in and password reset, within the window. The
    #: per-account lockout stops guessing at one account; this stops one
    #: address trying a few passwords at every account it can name.
    auth_failures_per_address: int = Field(default=30, ge=1)
    auth_failures_window_s: int = Field(default=60 * 15, ge=60)

    # OTP — public consent flow and data-subject sign-in
    otp_length: int = 6
    otp_ttl_s: int = 60 * 10
    otp_max_verify_attempts: int = 5
    otp_requests_per_contact_per_hour: int = 5
    otp_requests_per_token_per_hour: int = 20

    # How long the code in a staff invitation lasts. Hours, not minutes: nobody
    # is waiting at a code box for this one. The account is provisioned while
    # the administrator has the details to hand, and its owner reads the mail
    # when they next look - which may be after a weekend.
    staff_invite_ttl_h: int = 48

    # MFA — every staff role steps up with a code sent to the account's email.
    # It started as the two roles whose compromise is unbounded, the DPO and the
    # administrator; on 2026-09-06 it became every internal role, because the
    # others can still mint consent links, see consent records and move data.
    # The data subject is not in the list: she has no password to step up from,
    # and her sign-in *is* a one-time code. Derived from the role enum rather
    # than listed, so a role added later is covered on the day it arrives. A
    # deployment may narrow it through MFA_REQUIRED_ROLES, and answers for that.
    mfa_required_roles: Annotated[tuple[str, ...], NoDecode] = tuple(
        role.value for role in Role if role is not Role.DATA_SUBJECT
    )
    mfa_ttl_s: int = 60 * 5
    mfa_max_verify_attempts: int = 5

    #: APP_BASE_URL: this machine as people reach it - `http://<ip>` or
    #: `https://<name>`, no port and no path. The one address to change when
    #: the machine's does: the portal's and the console's addresses, the SSO
    #: return address and the allowed origins are built from it and the ports
    #: below, unless one of them is set by its own name.
    app_base_url: str = "http://localhost"
    #: CONSOLE_PORT / PORTAL_PORT / API_PORT: where each listens. Empty or 0:
    #: no port is written (a name behind a proxy on 80 or 443).
    console_port: int = 3000
    portal_port: int = 3001
    api_port: int = 8000
    #: CONSOLE_URL / PORTAL_URL / API_URL: for when the three run on
    #: different machines - each one's whole address, `http://<ip>:<port>`.
    #: One that is set is used as it is; one left empty is built from
    #: APP_BASE_URL and its port. (API_URL is for the frontends, which forward
    #: `/api` to it; the API only has to accept the line.)
    console_url: str = ""
    portal_url: str = ""
    api_url: str = ""

    #: The data principal's portal, as reached from outside: the base of every
    #: link the platform puts in a message to a person - a nomination's
    #: acceptance link, "withdraw here", "sign in to see your request". Port
    #: 3001 in development; the console is 3000 and has none of those pages,
    #: so a link built on the wrong one is a 404 in somebody's inbox.
    #: Empty: built from APP_BASE_URL and PORTAL_PORT.
    public_base_url: str = ""
    #: The staff console's public origin: the base of a link that sends a
    #: member of staff to a ticket or a request. Distinct from the portal above,
    #: which is where data principals and nominees go.
    #: Empty: built from APP_BASE_URL and CONSOLE_PORT.
    console_base_url: str = ""

    # ----------------------------------------------------------------- SSO
    #
    # The organisation's identity provider, for consent links minted
    # `audience_mode = sso` (ADR 0034): OpenID Connect, Authorization Code with
    # PKCE. Off by default; an `sso` link with it off answers that the service
    # is not available. Claim names are settings because the directory decides
    # them (open point OP-1).
    sso_enabled: bool = False
    #: The provider's issuer URL; discovery is `<issuer>/.well-known/openid-configuration`.
    sso_issuer: str = ""
    sso_client_id: str = ""
    sso_client_secret: SecretStr = SecretStr("")
    #: Where the provider sends the browser back: the portal's `/api/` path,
    #: which it forwards to the API (open point F-9).
    #: Empty: `<portal>/api/auth/sso/callback`.
    sso_redirect_url: str = ""
    sso_scopes: str = "openid email profile"
    sso_claim_employee_id: str = "employee_id"
    sso_claim_email: str = "email"
    sso_claim_name: str = "name"
    #: How long the provider has to answer one call before the person is told
    #: it did not answer (never that the link is invalid; review UX-3).
    sso_timeout_s: float = 8.0

    # ---------------------------------------------------------------- CORS
    #: Empty: the console's and the portal's addresses.
    cors_origins: Annotated[tuple[str, ...], NoDecode] = ()
    trusted_hosts: Annotated[tuple[str, ...], NoDecode] = ("*",)

    # ---------------------------------------------------------------- DKMS
    #
    # The key service. A separate process holding the key that makes this
    # database readable, so that a compromise of the API is not both.
    dkms_url: str = "http://localhost:32688"
    dkms_timeout_s: float = 5.0
    #: Records per call. The service refuses past DKMS_MAX_RECORDS; staying
    #: well under it keeps one slow batch from holding a connection open.
    dkms_batch_size: int = 500
    #: Switchable for a development database of plaintext rows, and for the
    #: tests that are about something else. Refused in production below: a
    #: deployment that silently stores plaintext is the exact failure the
    #: service exists to prevent.
    dkms_enabled: bool = False

    # ---------------------------------------------------------- public relay
    #: RELAY_INGRESS_KEY: the shared secret the inside relay collector
    #: (`backend/relay`) presents in `X-CMP-Relay-Key`. A request carrying it
    #: came from the public portal through the queue, and the sealed values in
    #: its JSON reply are opened here before it leaves, because the portal on
    #: AWS cannot reach the key service (`api.middleware.relay_open_sealed`).
    #: Empty: the middleware is off and every reply is served as stored. 32+
    #: characters in production; never the same value as any other secret.
    relay_ingress_key: SecretStr = SecretStr("")

    # ------------------------------------------------------------ monitoring
    #: METRICS_ALLOWED_IPS: the addresses (or networks, `10.0.5.0/28`) that may
    #: read `/metrics` and `/auth/monitoring-jwks` - the monitoring server's.
    #: Read from the socket, never from `X-Forwarded-For`; a request that came
    #: through a proxy (it carries that header) is refused whatever its socket,
    #: because a proxy on the same machine would otherwise look like loopback.
    #: Everyone else is answered 404. Default: this machine only.
    metrics_allowed_ips: Annotated[tuple[str, ...], NoDecode] = ("127.0.0.1", "::1")
    #: GRAFANA_URL: where "Open monitoring" sends an administrator, such as
    #: `https://grafana.internal.example`. Empty: monitoring sign-in is off and
    #: the console shows no button.
    grafana_url: str = ""
    #: MONITORING_TOKEN_PRIVATE_KEY: an RSA private key (PEM, 2048+ bits) that
    #: signs the one-minute token Grafana accepts (its JWT sign-in). Its own key,
    #: never a session or sealing secret. Empty: monitoring sign-in is off.
    monitoring_token_private_key: SecretStr = SecretStr("")
    #: MONITORING_TOKEN_PREVIOUS_PUBLIC_KEY: during a rotation, the old key's
    #: public half (PEM), still listed in the JWKS for a day so a token minted
    #: just before the switch verifies. Empty otherwise.
    monitoring_token_previous_public_key: str = ""

    #: The key the blind indexes are computed under. Separate from SECRET_KEY on
    #: purpose: rotating the session secret must not change every index, and
    #: the index key never leaves this process. 32+ bytes.
    blind_index_key: SecretStr = SecretStr("dev-only-blind-index-key-32-bytes-long!")

    # ---------------------------------------------------------------- uploads
    max_upload_bytes: int = 25 * 1024 * 1024  # 25 MB — approval proof, import manifest
    upload_root: str = "./var/uploads"
    allowed_proof_mime: Annotated[tuple[str, ...], NoDecode] = (
        "application/pdf",
        "image/png",
        "image/jpeg",
    )
    allowed_manifest_mime: Annotated[tuple[str, ...], NoDecode] = (
        "text/csv",
        "application/json",
        "application/vnd.ms-excel",
        "text/plain",
    )

    # ---------------------------------------------------------------- limits
    default_page_size: int = 50
    max_page_size: int = 200
    public_link_rate_per_minute: int = 60
    #: How long an outside holder stays in its ticket after the code (0049).
    holder_ticket_session_s: int = 60 * 60
    holder_ticket_cookie: str = "cmp_ticket"

    # ------------------------------------------------------------------ rights
    # "D" - the response period we publish for a rights request, in days. Rule
    # 14 sets an outer limit of ninety days and requires the period to be
    # published, so ninety is the default and the value here is what the rights
    # page and every acknowledgement state. Copied onto each request at receipt,
    # so changing it does not move a clock already running.
    #
    # Bounded to 1-90 (2026-11-20): a period beyond the outer limit would be
    # published to every requester and stamped on every request as a promise
    # the law does not allow, and zero or less is no period at all. A running
    # request keeps the date stamped at its receipt whatever this says now.
    rights_response_period_days: int = Field(default=90, ge=1, le=90)
    # Grievances may run on a different period from requests. Same default,
    # same limit.
    grievance_response_period_days: int = Field(default=90, ge=1, le=90)
    # The relative checkpoints on the clock: acknowledge, ticket the holders,
    # and stop collecting to collate - as days after receipt, and before D.
    # Each must fall inside the shorter of the two periods (checked below).
    rights_acknowledge_within_days: int = Field(default=2, ge=0)
    rights_tickets_within_days: int = Field(default=5, ge=0)
    rights_collate_before_days: int = Field(default=5, ge=0)
    # How long a released response stays downloadable from her dashboard.
    rights_download_ttl_days: int = 30
    # A request from the public form whose contact never verified is closed as
    # unverified after this many days, and audited. The neutral reply she got
    # said nothing either way; this is where the record says so too.
    rights_unverified_close_days: int = 7
    # How long a nominee has to accept a nomination before the link lapses.
    nomination_accept_ttl_days: int = 30

    # ------------------------------------------------------------------ exports
    # How long a consented list for the Data Collection Tool may be used after
    # it is generated: `list_valid_until` on every row, and the DCT tags nothing
    # captured after it. Short, because withdrawals since are not in the file.
    dct_list_valid_days: int = Field(default=7, ge=1, le=90)

    # ----------------------------------------------------------------- breach
    # The internal target for a duty Rule 7 says is due "without delay" - the
    # Board's initial intimation and the notices to principals - in hours from
    # becoming aware. The Rule sets no hours, and what the target is belongs
    # to Legal and the Programme, not to this file: unset, the register shows
    # the time elapsed and flags nothing. The 6 and 72 hours are statute and
    # live with the obligations they time (`cmp.domain.breach.clock`).
    breach_without_delay_target_hours: float | None = Field(default=None, gt=0)
    # Internal policy: the organisation's board hears of a breach within this
    # many minutes of a validation of yes (BD-02, ADR 0037). Read at that
    # validation and stored as its duty's due time; changing it moves no clock
    # already running.
    breach_org_board_minutes: int = Field(default=30, gt=0)
    # Who a breach ticket may be assigned to: an address on one of these
    # domains, checked on the server for every assignee and every colleague
    # (BD-12, ADR 0023). `cmp.local` is the seeded accounts' domain; production
    # refuses to start with the list empty or holding only that.
    #: Since 0075 (ADR 0046) only the first list of the organisation's own
    #: domains: the migration copies it into `organisation_domain`, which the
    #: administrator keeps from then on (Employee check). Changing it later
    #: changes nothing.
    breach_ticket_email_domains: Annotated[tuple[str, ...], NoDecode] = ("cmp.local",)

    #: EMAIL_CC_ADDRESSES: up to five addresses, comma-separated, copied on
    #: every email the catalogue lets be copied (`COPYABLE`), on top of the
    #: copies the office sets per email in Message templates. Never on an email
    #: carrying a code, a link or a person's own record (ADR 0029). Empty: none.
    email_cc_addresses: Annotated[tuple[str, ...], NoDecode] = ()

    #: EMAIL_REDIRECT_TO - test mode, for a UAT or test server: up to five
    #: addresses, comma-separated. While set, every message - all emails and
    #: every text - goes only to these, by email, saying whom it was for; no
    #: real recipient is written to. Refused in production. Empty: off.
    email_redirect_to: Annotated[tuple[str, ...], NoDecode] = ()

    # ---------------------------------------------------------------- external
    #: How the organisation names itself in messages ({organisation}).
    organisation_name: str = "SPARC"
    #: The brand typeface (2026-12-02). BRAND_FONT_FAMILY names it first in the
    #: font list of every email - a reader whose computer has it sees it; the
    #: rest see the system font as before. PDF_FONT_REGULAR and PDF_FONT_BOLD are
    #: its TrueType or OpenType files (.ttf/.otf, not .woff2) for the PDFs the
    #: platform makes - reports, certificates, consent records; both or neither,
    #: and they must exist, or startup stops. Unset: Noto Sans, as before. The
    #: Indian scripts stay Noto's either way. The consoles have their own
    #: setting (public/fonts/brand/README.md).
    brand_font_family: str = ""
    pdf_font_regular: str = ""
    pdf_font_bold: str = ""
    #: SENDER_EMAIL: the address every email comes from. (The older name
    #: NOTIFICATION_EMAIL_FROM is read too.)
    notification_email_from: str = Field(
        default="privacy@example.org",
        validation_alias=AliasChoices("sender_email", "notification_email_from"),
    )
    external_http_timeout_s: float = 10.0  # never infinite — checklist §13
    external_http_retries: int = 3

    # ------------------------------------------------------------- transports
    # Which adapter each seam in `cmp.infrastructure` uses. All three default to
    # the local, non-delivering option on purpose: a misconfigured staging box
    # that quietly writes to a file is a far better failure than one that starts
    # emailing and texting real people the first time somebody signs in.
    #: Not a setting to make: email goes to the mail server when SMTP_SERVER
    #: is set, and to the local outbox when it is not (`email_mode`). Kept so
    #: a test can choose `null`, and so an older .env that names it loads.
    email_transport: Literal["console", "smtp", "null"] | None = None
    sms_transport: Literal["console", "http", "sns", "null"] = "console"
    storage_backend: Literal["local", "object"] = "local"

    # Email: five settings and nothing else (docs/email/README.md).
    #: SMTP_SERVER: the mail server. Empty: email is written to the local
    #: outbox instead (local and test only). (SMTP_HOST is read too.)
    smtp_host: str = Field(default="", validation_alias=AliasChoices("smtp_server", "smtp_host"))
    #: SMTP_PORT: 465 is SSL from the first byte, 587 is STARTTLS, anything
    #: else (25) is a plain connection to an internal relay.
    smtp_port: int = 25
    #: SMTP_USERNAME / SMTP_PASSWORD: the login. Empty: no login.
    smtp_username: str = ""
    smtp_password: SecretStr = SecretStr("")
    #: No longer used - the port decides how the connection is protected.
    #: Accepted so an .env written before 2026-10-06 still loads.
    smtp_use_tls: bool | None = None

    @property
    def email_mode(self) -> Literal["console", "smtp", "null"]:
        """Where email goes: the mail server when SMTP_SERVER is set,
        otherwise the local outbox."""
        if self.email_transport:
            return self.email_transport
        return "smtp" if self.smtp_host.strip() else "console"

    # The HTTP SMS transport: a JSON POST to a gateway of the deployment's
    # choosing, authenticated with a bearer token. Provider-specific shapes
    # (Twilio, MSG91, ...) are a thin adapter service in front of this, so the
    # platform carries no provider SDK and no provider credentials.
    sms_http_url: str = ""
    sms_http_token: SecretStr = SecretStr("")
    sms_http_sender: str = ""

    # Amazon SNS (ADR 0043): each text published straight to the phone number.
    # Credentials are the standard AWS chain of the process's environment
    # (AWS_PROFILE and AWS_SHARED_CREDENTIALS_FILE, or a credential_process
    # for IAM Roles Anywhere); the proxy is HTTPS_PROXY and NO_PROXY. Neither
    # is a setting here, so no AWS secret is ever in this file's reach.
    #: SMS_SNS_REGION: where texts are sent from. Mumbai, the relay's Region.
    sms_sns_region: str = "ap-south-1"
    #: SMS_SNS_SENDER_ID: the sender name, where the country shows one. India
    #: shows only a name registered with TRAI and AWS: leave it empty until then.
    sms_sns_sender_id: str = ""
    #: SMS_DEFAULT_COUNTRY_CODE: digits, no plus, put in front of a mobile
    #: stored without a country code. The stored value never changes.
    sms_default_country_code: str = "91"

    # Object storage: MinIO or another S3-compatible store (STORAGE_BACKEND=object).
    # The reference recorded in the database stays relative, so the endpoint,
    # bucket and prefix live here and never reach a table that gets exported.
    #: STORAGE_ENDPOINT_URL: the MinIO server, e.g. https://minio.example:9000.
    #: Empty: Amazon S3 itself.
    storage_endpoint_url: str = ""
    storage_bucket: str = ""
    #: STORAGE_PREFIX: a folder inside the bucket, for a bucket shared with others.
    storage_prefix: str = ""
    #: MinIO answers any region; us-east-1 is its default.
    storage_region: str | None = None
    #: STORAGE_ACCESS_KEY / STORAGE_SECRET_KEY: the MinIO service account.
    #: Both empty: the standard AWS chain of the process's environment.
    storage_access_key: str = ""
    storage_secret_key: SecretStr = SecretStr("")
    #: STORAGE_CA_BUNDLE: a CA file for a MinIO certificate from an internal CA.
    storage_ca_bundle: str = ""
    storage_timeout_s: float = 10.0

    # ---------------------------------------------------------------- logging
    log_level: str = "INFO"
    log_json: bool = True

    @field_validator(
        "cors_origins",
        "trusted_hosts",
        "mfa_required_roles",
        "allowed_proof_mime",
        "allowed_manifest_mime",
        "breach_ticket_email_domains",
        "postgres_hosts",
        "email_cc_addresses",
        "email_redirect_to",
        "metrics_allowed_ips",
        mode="before",
    )
    @classmethod
    def _split_csv(cls, v: object) -> object:
        """Accept `a,b,c` from the environment.

        These fields are annotated `NoDecode` so pydantic-settings hands us the
        raw string instead of trying to JSON-parse it first. Without that, a
        perfectly ordinary `CORS_ORIGINS=http://a,http://b` in a .env file fails
        at startup with a JSON decoding error that names neither the field nor
        the cause.
        """
        if isinstance(v, str):
            return tuple(part.strip() for part in v.split(",") if part.strip())
        return v

    @field_validator("metrics_allowed_ips")
    @classmethod
    def _metrics_networks(cls, v: tuple[str, ...]) -> tuple[str, ...]:
        """Each an address or a network; a typo fails at startup, not at the
        first scrape that is refused."""
        import ipaddress

        out: list[str] = []
        for raw in v:
            item = raw.strip()
            if not item:
                continue
            try:
                ipaddress.ip_network(item, strict=False)
            except ValueError as exc:
                raise ValueError(f"not an address or network: {item[:60]!r}") from exc
            out.append(item)
        return tuple(out)

    @field_validator("brand_font_family")
    @classmethod
    def _font_family(cls, v: str) -> str:
        v = v.strip()
        if v and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _-]{0,63}", v):
            raise ValueError(
                "BRAND_FONT_FAMILY must be a plain font family name, such as SamsungOne"
            )
        return v

    @model_validator(mode="after")
    def _pdf_fonts_exist(self) -> Settings:
        regular, bold = self.pdf_font_regular.strip(), self.pdf_font_bold.strip()
        if bool(regular) != bool(bold):
            raise ValueError("PDF_FONT_REGULAR and PDF_FONT_BOLD are set together, or neither")
        for name, value in (("PDF_FONT_REGULAR", regular), ("PDF_FONT_BOLD", bold)):
            if value:
                path = Path(value)
                if not path.is_file():
                    raise ValueError(f"{name}: no such file: {value}")
                if path.suffix.lower() not in (".ttf", ".otf"):
                    raise ValueError(f"{name} must be a .ttf or .otf file")
        return self

    @field_validator("grafana_url")
    @classmethod
    def _grafana_url(cls, v: str) -> str:
        v = v.strip().rstrip("/")
        if v and not v.startswith(("https://", "http://")):
            raise ValueError("GRAFANA_URL must be an http(s):// address, or empty")
        return v

    @field_validator("email_cc_addresses", "email_redirect_to")
    @classmethod
    def _cc_addresses(cls, v: tuple[str, ...]) -> tuple[str, ...]:
        """Each an email address, lower-cased, once; at most five. A typo here
        would fail every email it applies to at send time, so it fails at
        startup."""
        seen: list[str] = []
        for raw in v:
            address = raw.strip().lower()
            local, _, domain = address.partition("@")
            if not local or "." not in domain or " " in address or len(address) > 255:
                raise ValueError(f"not an email address: {raw[:60]!r}")
            if address not in seen:
                seen.append(address)
        if len(seen) > 5:
            raise ValueError("at most five addresses")
        return tuple(seen)

    @model_validator(mode="after")
    def _rights_checkpoints_fit_the_period(self) -> Settings:
        """A checkpoint after the response is due is a clock that cannot be
        read: acknowledge and ticket the holders before D, collate after D0."""
        period = min(self.rights_response_period_days, self.grievance_response_period_days)
        for name in (
            "rights_acknowledge_within_days",
            "rights_tickets_within_days",
            "rights_collate_before_days",
        ):
            if getattr(self, name) >= period:
                raise ValueError(
                    f"{name.upper()} must be fewer days than the response period ({period})"
                )
        return self

    @model_validator(mode="after")
    def _addresses(self) -> Settings:
        """Build every address that was not given by name from APP_BASE_URL
        and the ports, so a machine whose address changes has one line to
        change. Runs before the guards below, which read what it builds."""
        base = self.app_base_url.strip().rstrip("/")
        if not re.fullmatch(r"https?://[^/\s:]+|https?://\[[0-9A-Fa-f:]+\]", base):
            raise ValueError(
                "APP_BASE_URL must be http://<ip or name> or https://<name>, "
                "with no port and no path"
            )

        def at(port: int) -> str:
            return f"{base}:{port}" if port else base

        def part(given: str, port: int) -> str:
            """A part's own address: `http://<ip>` gets that part's port,
            one written with a port, or an https name, is used as it is."""
            url = given.strip().rstrip("/")
            if url.startswith("http://") and port and not re.search(r":\d+$", url):
                return f"{url}:{port}"
            return url

        built = {
            "app_base_url": base,
            "public_base_url": self.public_base_url.strip().rstrip("/")
            or part(self.portal_url, self.portal_port)
            or at(self.portal_port),
            "console_base_url": self.console_base_url.strip().rstrip("/")
            or part(self.console_url, self.console_port)
            or at(self.console_port),
        }
        built["sso_redirect_url"] = (
            self.sso_redirect_url.strip() or f"{built['public_base_url']}/api/auth/sso/callback"
        )
        for name in ("console_url", "portal_url", "api_url"):
            given = getattr(self, name).strip()
            if given and not re.fullmatch(r"https?://[^/\s]+/?", given):
                raise ValueError(f"{name.upper()} must be http(s)://<ip or name>[:port], no path")
        for name, value in built.items():
            object.__setattr__(self, name, value)
        if not self.cors_origins:
            origins = tuple(dict.fromkeys((built["console_base_url"], built["public_base_url"])))
            object.__setattr__(self, "cors_origins", origins)
        return self

    @model_validator(mode="after")
    def _production_guards(self) -> Settings:
        """Refuse to boot production with development defaults."""
        if self.environment == "production":
            weak = self.secret_key.get_secret_value()
            if weak.startswith("dev-only") or len(weak) < 32:
                raise ValueError("SECRET_KEY must be a real 32+ byte secret in production")
            if self.postgres_password.get_secret_value() in {"cmp", "postgres", ""}:
                raise ValueError("POSTGRES_PASSWORD must not be a default in production")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true in production")
            if self.debug:
                raise ValueError("DEBUG must be false in production")
            if "*" in self.cors_origins:
                raise ValueError("CORS_ORIGINS must be explicit in production")
            # An `sso` link signs a person in on the provider's word alone: a
            # missing secret or a plain-HTTP issuer would let that word be forged.
            if self.sso_enabled and not self.sso_client_secret.get_secret_value():
                raise ValueError("SSO_CLIENT_SECRET must be set when SSO_ENABLED in production")
            if self.sso_enabled and not self.sso_issuer.startswith("https://"):
                raise ValueError("SSO_ISSUER must be an https:// URL in production")
            # A transport that does not deliver is a sign-in nobody can
            # complete. In production the choice has to be explicit and real.
            # Test mode writes to nobody real: a production that redirected
            # would send nobody their sign-in code.
            if self.email_redirect_to:
                raise ValueError(
                    "EMAIL_REDIRECT_TO is for test servers; it must be empty in production"
                )
            if self.email_mode != "smtp" or not self.smtp_host.strip():
                raise ValueError("SMTP_SERVER must be set in production: email has to be delivered")
            # Mail from a placeholder domain is mail nobody can reply to, and
            # mail a real server is entitled to refuse.
            if self.notification_email_from.lower().endswith(("@example.org", "@example.com")):
                raise ValueError("NOTIFICATION_EMAIL_FROM must be a real address in production")
            if self.sms_transport not in ("http", "sns"):
                raise ValueError("SMS_TRANSPORT must be http or sns in production")
            # The switch exists for a development database of plaintext rows.
            # Off in production means personal data written in the clear, with
            # nothing in the system ever reporting it - which is the failure
            # the key service exists to prevent.
            if not self.dkms_enabled:
                raise ValueError("DKMS_ENABLED must be true in production")
            # "Internal" is only as good as this list: empty, nobody could be
            # asked; the development domain alone, nobody real could.
            domains = {d.lower() for d in self.breach_ticket_email_domains}
            if not domains or domains == {"cmp.local"}:
                raise ValueError(
                    "BREACH_TICKET_EMAIL_DOMAINS must name the organisation's own domains "
                    "in production"
                )
            bik = self.blind_index_key.get_secret_value()
            if bik.startswith("dev-only") or len(bik) < 32:
                raise ValueError("BLIND_INDEX_KEY must be a real 32+ byte secret in production")
            # Whoever holds it is served opened personal values. Off (empty) is
            # allowed; a short one is a key somebody could guess.
            if self.grafana_url and not self.grafana_url.startswith("https://"):
                raise ValueError("GRAFANA_URL must be an https:// address in production")
            relay_key = self.relay_ingress_key.get_secret_value()
            if relay_key and len(relay_key) < 32:
                raise ValueError(
                    "RELAY_INGRESS_KEY must be a real 32+ character secret in production, or empty"
                )
        if self.storage_backend == "object":
            # Refused at start-up rather than at the first upload (review SCALE-5).
            if not self.storage_bucket.strip():
                raise ValueError("STORAGE_BUCKET is required with STORAGE_BACKEND=object")
            if bool(self.storage_access_key) != bool(self.storage_secret_key.get_secret_value()):
                raise ValueError("STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY go together")
            endpoint = self.storage_endpoint_url.strip()
            if endpoint and not endpoint.startswith(("https://", "http://")):
                raise ValueError("STORAGE_ENDPOINT_URL must be an http(s):// address")
            if self.is_production and endpoint.startswith("http://"):
                # Proofs, extracts and responses are personal data in transit.
                raise ValueError("STORAGE_ENDPOINT_URL must be https:// in production")
            if self.storage_ca_bundle and not Path(self.storage_ca_bundle).is_file():
                raise ValueError("STORAGE_CA_BUNDLE is not a readable file")
        if self.sms_transport == "http" and not self.sms_http_url.startswith("https://"):
            raise ValueError("SMS_HTTP_URL must be an https:// gateway when SMS_TRANSPORT=http")
        if self.sms_transport == "sns":
            # Any environment: each of these is a text that would be refused
            # one at a time, at the moment somebody is waiting for a code.
            if not re.fullmatch(r"[a-z]{2}(-[a-z]+)+-[0-9]", self.sms_sns_region.strip()):
                raise ValueError(
                    "SMS_SNS_REGION must be an AWS Region, such as ap-south-1, "
                    "when SMS_TRANSPORT=sns"
                )
            if self.sms_default_country_code != "91":
                # Texts go to Indian mobiles only (the product owner, 2026-11-20).
                raise ValueError("SMS_DEFAULT_COUNTRY_CODE must be 91: texts go to India only")
            sender = self.sms_sns_sender_id
            if sender and not (
                re.fullmatch(r"[A-Za-z0-9-]{3,11}", sender) and re.search(r"[A-Za-z]", sender)
            ):
                raise ValueError(
                    "SMS_SNS_SENDER_ID must be 3 to 11 letters, digits or hyphens, "
                    "with at least one letter; or empty"
                )
        return self

    @model_validator(mode="after")
    def _monitoring_key_usable(self) -> Settings:
        """A signing key that does not load fails at startup, not at the first
        administrator who opens the monitoring."""
        pem = self.monitoring_token_private_key.get_secret_value()
        if pem:
            from cryptography.hazmat.primitives import serialization
            from cryptography.hazmat.primitives.asymmetric.rsa import RSAPrivateKey

            try:
                key = serialization.load_pem_private_key(pem.encode(), password=None)
            except (ValueError, TypeError) as exc:
                raise ValueError("MONITORING_TOKEN_PRIVATE_KEY is not a PEM private key") from exc
            if not isinstance(key, RSAPrivateKey) or key.key_size < 2048:
                raise ValueError("MONITORING_TOKEN_PRIVATE_KEY must be an RSA key of 2048+ bits")
        return self

    @property
    def db_servers(self) -> tuple[tuple[str, int], ...]:
        """(host, port) of every server: POSTGRES_HOSTS, or POSTGRES_HOST alone."""
        if not self.postgres_hosts:
            return ((self.postgres_host, self.postgres_port),)
        servers = []
        for entry in self.postgres_hosts:
            host, _, port = entry.strip().rpartition(":")
            if not host:
                host, port = entry.strip(), str(self.postgres_port)
            servers.append((host, int(port)))
        return tuple(servers)

    @property
    def has_replicas(self) -> bool:
        return len(self.db_servers) > 1

    def _dsn(self, target: str) -> str:
        user = quote(self.postgres_user, safe="")
        pwd = quote(self.postgres_password.get_secret_value(), safe="")
        hosts = ",".join(f"{h}:{p}" for h, p in self.db_servers)
        query = f"connect_timeout={self.db_connect_timeout_s}"
        if self.has_replicas:
            query += f"&target_session_attrs={target}"
        return f"postgresql://{user}:{pwd}@{hosts}/{quote(self.postgres_db, safe='')}?{query}"

    @property
    def dsn(self) -> str:
        """The server that accepts writes, whichever of POSTGRES_HOSTS it is now."""
        return self._dsn("read-write")

    @property
    def read_dsn(self) -> str:
        """A replica for reading while no server accepts writes: a standby if
        one answers, otherwise any server that does."""
        return self._dsn("prefer-standby")

    @property
    def sqlalchemy_url(self) -> str:
        """`dsn` as SQLAlchemy writes it, for Alembic: several hosts go in the
        query, as the psycopg dialect expects."""
        user = quote(self.postgres_user, safe="")
        pwd = quote(self.postgres_password.get_secret_value(), safe="")
        db = quote(self.postgres_db, safe="")
        query = f"connect_timeout={self.db_connect_timeout_s}"
        if not self.has_replicas:
            h, p = self.db_servers[0]
            return f"postgresql+psycopg://{user}:{pwd}@{h}:{p}/{db}?{query}"
        hosts = "&".join(f"host={h}:{p}" for h, p in self.db_servers)
        return (
            f"postgresql+psycopg://{user}:{pwd}@/{db}?{hosts}&{query}"
            "&target_session_attrs=read-write"
        )

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings: Annotated[Settings, "process-wide singleton"] = get_settings()

# Users API

Generated from `backend/api/openapi.json`. **16 operations.**

For each operation the information is deliberately ordered as **API → Validation → Payload → Response**.

## Contents

1. [`GET /users/staff`](#1_get_users_staff)
2. [`GET /users/collection-owners`](#2_get_users_collection_owners)
3. [`GET /users`](#3_get_users)
4. [`POST /users`](#4_post_users)
5. [`POST /users/{user_uuid}/invite`](#5_post_users_user_uuid_invite)
6. [`GET /users/hr-pocs`](#6_get_users_hr_pocs)
7. [`GET /users/{user_uuid}`](#7_get_users_user_uuid)
8. [`PATCH /users/{user_uuid}`](#8_patch_users_user_uuid)
9. [`PUT /users/{user_uuid}/processors`](#9_put_users_user_uuid_processors)
10. [`PUT /users/{user_uuid}/categories`](#10_put_users_user_uuid_categories)
11. [`POST /users/{user_uuid}/role`](#11_post_users_user_uuid_role)
12. [`POST /users/{user_uuid}/deactivate`](#12_post_users_user_uuid_deactivate)
13. [`POST /users/{user_uuid}/reactivate`](#13_post_users_user_uuid_reactivate)
14. [`DELETE /users/{user_uuid}/sessions`](#14_delete_users_user_uuid_sessions)
15. [`POST /users/{user_uuid}/mfa/reset`](#15_post_users_user_uuid_mfa_reset)
16. [`GET /users/{user_uuid}/person-type-history`](#16_get_users_user_uuid_person_type_history)

<a id="1_get_users_staff"></a>
## 1. `GET /users/staff` — Active staff, for naming a processor's respondent

### API

- **Operation ID:** `staff_directory_users_staff_get`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

Naming who answers a rights-request ticket for an in-house processor
means picking an account. Four fields, active staff only, and only for the
two roles that manage the registry - not a way around the register.

`role` narrows it to one role: the DCO Admins an office chooses between
when a project's ticket goes to one of them (0069).

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `role` | query | No | [`Role`](#schema-role) or `null` | — | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | array of [`CollectionOwner`](#schema-collectionowner) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
[
  {
    "uuid": "00000000-0000-4000-8000-000000000000",
    "full_name": "string",
    "email": "string",
    "role": "string"
  }
]
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="2_get_users_collection_owners"></a>
## 2. `GET /users/collection-owners` — Active DCOs and RCOs, for source ownership

### API

- **Operation ID:** `collection_owners_users_collection_owners_get`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

The ownership lookup.

Making somebody accountable for a data source means picking a person, and
the people who do it - a DCO Admin routing a project, an R&D owner naming an
RCO - cannot read the account register. Without this the operation is
unsatisfiable: the form has nothing to offer.

Scoped to exactly what the choice needs - active DCOs and RCOs, four fields -
so it is not a way around the register's own restrictions. Declared before
`/users/{uuid}` so the literal path is matched first.

`processor` keeps those who collect for it (0050): the people one of its
sources can be handed to.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `processor` | query | No | `string` or `null` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | array of [`CollectionOwner`](#schema-collectionowner) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
[
  {
    "uuid": "00000000-0000-4000-8000-000000000000",
    "full_name": "string",
    "email": "string",
    "role": "string"
  }
]
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="3_get_users"></a>
## 3. `GET /users` — The staff and subject register

### API

- **Operation ID:** `list_users_users_get`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

`person` is one account by uuid: the destination of a link that names someone.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `role` | query | No | [`Role`](#schema-role) or `null` | — | — |
| `status` | query | No | [`UserStatus`](#schema-userstatus) or `null` | — | — |
| `person_type` | query | No | [`PersonType`](#schema-persontype) or `null` | — | — |
| `q` | query | No | `string` or `null` | max length: `100` | — |
| `person` | query | No | `string` or `null` | format: `uuid` | — |
| `limit` | query | No | `integer` or `null` | minimum: `1`; maximum: `200` | — |
| `cursor` | query | No | `string` or `null` | max length: `512` | — |
| `sort` | query | No | `string` or `null` | max length: `64` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`Page_UserOut_`](#schema-page_userout) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "items": [
    {
      "uuid": "00000000-0000-4000-8000-000000000000",
      "person_no": "…",
      "username": "…",
      "full_name": "string",
      "email": "…",
      "mobile": "…",
      "organization_id": "…",
      "role": "string",
      "person_type": "…",
      "status": "string",
      "office_uuid": "…",
      "office_name": "…",
      "created_at": "string",
      "updated_at": "string",
      "sources": "…",
      "processors": "…",
      "categories": "…"
    }
  ],
  "next_cursor": "string",
  "total": 1
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="4_post_users"></a>
## 4. `POST /users` — Create User

### API

- **Operation ID:** `create_user_users_post`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

Provision a staff account. Administrators only - no self-registration.

### Validation

No path, query, header, or cookie parameters are declared for this operation.

### Payload

Request body required: **yes**.

**Content type:** `application/json`  
**Schema:** [`CreateUser`](#schema-createuser)

```json
{
  "full_name": "string",
  "email": "string",
  "role": "string",
  "username": "string",
  "mobile": "string",
  "organization_id": "string",
  "person_type": "string",
  "source_uuids": [
    "00000000-0000-4000-8000-000000000000"
  ],
  "processor_uuids": [
    "00000000-0000-4000-8000-000000000000"
  ],
  "office_uuid": "00000000-0000-4000-8000-000000000000"
}
```

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `201` | Successful Response | `application/json` | [`UserOut`](#schema-userout) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `201` `application/json` response:**

```json
{
  "uuid": "00000000-0000-4000-8000-000000000000",
  "person_no": 1,
  "username": "string",
  "full_name": "string",
  "email": "string",
  "mobile": "string",
  "organization_id": "string",
  "role": "string",
  "person_type": "string",
  "status": "string",
  "office_uuid": "00000000-0000-4000-8000-000000000000",
  "office_name": "string",
  "created_at": "string",
  "updated_at": "string",
  "sources": [
    "string"
  ],
  "processors": [
    {
      "processor_uuid": "…",
      "legal_name": "…",
      "is_in_house": "…",
      "status": "…"
    }
  ],
  "categories": [
    {
      "category_uuid": "…",
      "category_code": "…",
      "name": "…",
      "status": "…"
    }
  ]
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="5_post_users_user_uuid_invite"></a>
## 5. `POST /users/{user_uuid}/invite` — Send the invitation again

### API

- **Operation ID:** `resend_invitation_users__user_uuid__invite_post`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

Write to somebody again about the account waiting for them.

Needed because the invitation is dispatched optionally - the account is
created whether or not the message could be queued - and a message nobody
received is invisible to everybody except the person waiting for it.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`Acknowledged`](#schema-acknowledged) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "ok": true,
  "message": "string"
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="6_get_users_hr_pocs"></a>
## 6. `GET /users/hr-pocs` — Active HR PoCs, for a picker

### API

- **Operation ID:** `hr_pocs_users_hr_pocs_get`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

`category` keeps those assigned to it. Declared before `/{user_uuid}`,
which would otherwise read `hr-pocs` as a uuid and refuse it.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `category` | query | No | `string` or `null` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | array of [`HrPoc`](#schema-hrpoc) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
[
  {
    "uuid": "00000000-0000-4000-8000-000000000000",
    "full_name": "string",
    "email": "string"
  }
]
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="7_get_users_user_uuid"></a>
## 7. `GET /users/{user_uuid}` — Get User

### API

- **Operation ID:** `get_user_users__user_uuid__get`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`UserOut`](#schema-userout) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "uuid": "00000000-0000-4000-8000-000000000000",
  "person_no": 1,
  "username": "string",
  "full_name": "string",
  "email": "string",
  "mobile": "string",
  "organization_id": "string",
  "role": "string",
  "person_type": "string",
  "status": "string",
  "office_uuid": "00000000-0000-4000-8000-000000000000",
  "office_name": "string",
  "created_at": "string",
  "updated_at": "string",
  "sources": [
    "string"
  ],
  "processors": [
    {
      "processor_uuid": "…",
      "legal_name": "…",
      "is_in_house": "…",
      "status": "…"
    }
  ],
  "categories": [
    {
      "category_uuid": "…",
      "category_code": "…",
      "name": "…",
      "status": "…"
    }
  ]
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="8_patch_users_user_uuid"></a>
## 8. `PATCH /users/{user_uuid}` — Update User

### API

- **Operation ID:** `update_user_users__user_uuid__patch`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

Name, mobile, organisation id. A changed mobile is sent a code.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

Request body required: **yes**.

**Content type:** `application/json`  
**Schema:** [`UpdateUser`](#schema-updateuser)

```json
{
  "full_name": "string",
  "mobile": "string",
  "organization_id": "string"
}
```

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`UserOut`](#schema-userout) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "uuid": "00000000-0000-4000-8000-000000000000",
  "person_no": 1,
  "username": "string",
  "full_name": "string",
  "email": "string",
  "mobile": "string",
  "organization_id": "string",
  "role": "string",
  "person_type": "string",
  "status": "string",
  "office_uuid": "00000000-0000-4000-8000-000000000000",
  "office_name": "string",
  "created_at": "string",
  "updated_at": "string",
  "sources": [
    "string"
  ],
  "processors": [
    {
      "processor_uuid": "…",
      "legal_name": "…",
      "is_in_house": "…",
      "status": "…"
    }
  ],
  "categories": [
    {
      "category_uuid": "…",
      "category_code": "…",
      "name": "…",
      "status": "…"
    }
  ]
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="9_put_users_user_uuid_processors"></a>
## 9. `PUT /users/{user_uuid}/processors` — Set the processors a DCO or an RCO collects for

### API

- **Operation ID:** `set_processors_users__user_uuid__processors_put`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

The whole set (0050). A DCO or an RCO sees the data sources of these
processors and no others, and registers new ones only under them. A
processor whose sources they are still accountable for is not taken away:
hand the sources on first, on each source.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

Request body required: **yes**.

**Content type:** `application/json`  
**Schema:** [`SetProcessors`](#schema-setprocessors)

```json
{
  "processor_uuids": [
    "00000000-0000-4000-8000-000000000000"
  ]
}
```

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | array of [`CollectorProcessor`](#schema-collectorprocessor) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
[
  {
    "processor_uuid": "00000000-0000-4000-8000-000000000000",
    "legal_name": "string",
    "is_in_house": true,
    "status": "string"
  }
]
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="10_put_users_user_uuid_categories"></a>
## 10. `PUT /users/{user_uuid}/categories` — Set the categories an HR PoC runs activities in

### API

- **Operation ID:** `set_categories_users__user_uuid__categories_put`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

The whole set (0052). An HR PoC sees the categories named here and the
activities run under them, and no others.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

Request body required: **yes**.

**Content type:** `application/json`  
**Schema:** [`SetCategories`](#schema-setcategories)

```json
{
  "category_uuids": [
    "00000000-0000-4000-8000-000000000000"
  ]
}
```

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | array of [`PocCategory`](#schema-poccategory) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
[
  {
    "category_uuid": "00000000-0000-4000-8000-000000000000",
    "category_code": "string",
    "name": "string",
    "status": "string"
  }
]
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="11_post_users_user_uuid_role"></a>
## 11. `POST /users/{user_uuid}/role` — Change a role

### API

- **Operation ID:** `change_role_users__user_uuid__role_post`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

Request body required: **yes**.

**Content type:** `application/json`  
**Schema:** [`RoleChange`](#schema-rolechange)

```json
{
  "role": "string",
  "reason": "string",
  "office_uuid": "00000000-0000-4000-8000-000000000000"
}
```

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`Acknowledged`](#schema-acknowledged) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "ok": true,
  "message": "string"
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="12_post_users_user_uuid_deactivate"></a>
## 12. `POST /users/{user_uuid}/deactivate` — Deactivate

### API

- **Operation ID:** `deactivate_users__user_uuid__deactivate_post`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

End a member of staff's access, or switch a data principal's account off.

For staff the role and the password go and the person stays as a data
principal; a data principal's account is switched off (`users.deactivate`).

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`Acknowledged`](#schema-acknowledged) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "ok": true,
  "message": "string"
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="13_post_users_user_uuid_reactivate"></a>
## 13. `POST /users/{user_uuid}/reactivate` — Reactivate

### API

- **Operation ID:** `reactivate_users__user_uuid__reactivate_post`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`Acknowledged`](#schema-acknowledged) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "ok": true,
  "message": "string"
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="14_delete_users_user_uuid_sessions"></a>
## 14. `DELETE /users/{user_uuid}/sessions` — Force logout

### API

- **Operation ID:** `force_logout_users__user_uuid__sessions_delete`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`Acknowledged`](#schema-acknowledged) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "ok": true,
  "message": "string"
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="15_post_users_user_uuid_mfa_reset"></a>
## 15. `POST /users/{user_uuid}/mfa/reset` — Reset Mfa

### API

- **Operation ID:** `reset_mfa_users__user_uuid__mfa_reset_post`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`Acknowledged`](#schema-acknowledged) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
{
  "ok": true,
  "message": "string"
}
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

<a id="16_get_users_user_uuid_person_type_history"></a>
## 16. `GET /users/{user_uuid}/person-type-history` — Person Type History

### API

- **Operation ID:** `person_type_history_users__user_uuid__person_type_history_get`
- **Access:** Role-controlled `users` operation. See [`../../roles/README.md`](../../roles/README.md).

A type change never creates a second account.

If an employee becomes a volunteer and gets a new row, her rights requests
return half her data and nobody notices until she complains.

### Validation

| Parameter | Location | Required | Type | Constraints | Description |
|---|---|---:|---|---|---|
| `user_uuid` | path | Yes | `string` | format: `uuid` | — |

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | array of [`PersonTypeHistoryOut`](#schema-persontypehistoryout) |
| `422` | Validation Error | `application/json` | [`HTTPValidationError`](#schema-httpvalidationerror) |

**Example `200` `application/json` response:**

```json
[
  {
    "history_uuid": "00000000-0000-4000-8000-000000000000",
    "from_type": "string",
    "to_type": "string",
    "reason": "string",
    "changed_at": "string",
    "changed_by_uuid": "00000000-0000-4000-8000-000000000000",
    "changed_by_name": "string"
  }
]
```

**Example `422` `application/json` response:**

```json
{
  "detail": [
    {
      "loc": [
        "…"
      ],
      "msg": "string",
      "type": "string",
      "input": "string",
      "ctx": {}
    }
  ]
}
```

# Referenced schemas

<a id="schema-acknowledged"></a>
#### `Acknowledged`

For state changes whose only interesting output is that they happened.

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `ok` | `boolean` | No | default: `True` | — |
| `message` | `string` or `null` | No | — | — |

<a id="schema-createuser"></a>
#### `CreateUser`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `full_name` | `string` | Yes | min length: `1`; max length: `200` | — |
| `email` | `string` | Yes | max length: `255`; format: `email` | — |
| `role` | `string` | Yes | — | — |
| `username` | `string` or `null` | No | max length: `120` | — |
| `mobile` | `string` or `null` | No | min length: `6`; max length: `20`; pattern: `^\+?[0-9 \-]+$` | — |
| `organization_id` | `string` or `null` | No | max length: `60` | — |
| `person_type` | `string` or `null` | No | — | — |
| `source_uuids` | array of `string` | No | — | — |
| `processor_uuids` | array of `string` | No | — | — |
| `office_uuid` | `string` or `null` | No | format: `uuid` | — |

<a id="schema-httpvalidationerror"></a>
#### `HTTPValidationError`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `detail` | array of [`ValidationError`](#schema-validationerror) | No | — | — |

<a id="schema-page_userout"></a>
#### `Page_UserOut_`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `items` | array of [`UserOut`](#schema-userout) | Yes | — | — |
| `next_cursor` | `string` or `null` | No | — | Opaque. Pass back as ?cursor= for the next page. |
| `total` | `integer` or `null` | No | — | Total matching rows where it is cheap to know. Null means not counted. |

<a id="schema-rolechange"></a>
#### `RoleChange`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `role` | `string` | Yes | — | — |
| `reason` | `string` or `null` | No | max length: `500` | — |
| `office_uuid` | `string` or `null` | No | format: `uuid` | — |

<a id="schema-setcategories"></a>
#### `SetCategories`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `category_uuids` | array of `string` | No | — | — |

<a id="schema-setprocessors"></a>
#### `SetProcessors`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `processor_uuids` | array of `string` | No | — | — |

<a id="schema-updateuser"></a>
#### `UpdateUser`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `full_name` | `string` or `null` | No | min length: `1`; max length: `200` | — |
| `mobile` | `string` or `null` | No | min length: `6`; max length: `20`; pattern: `^\+?[0-9 \-]+$` | — |
| `organization_id` | `string` or `null` | No | max length: `60` | — |

<a id="schema-userout"></a>
#### `UserOut`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `uuid` | `string` | Yes | format: `uuid` | — |
| `person_no` | `integer` or `null` | No | — | — |
| `username` | `string` or `null` | Yes | — | — |
| `full_name` | `string` | Yes | — | — |
| `email` | `string` or `null` | Yes | — | — |
| `mobile` | `string` or `null` | Yes | — | — |
| `organization_id` | `string` or `null` | Yes | — | — |
| `role` | `string` | Yes | — | — |
| `person_type` | `string` or `null` | Yes | — | — |
| `status` | `string` | Yes | — | — |
| `office_uuid` | `string` or `null` | No | format: `uuid` | — |
| `office_name` | `string` or `null` | No | — | — |
| `created_at` | `object` | Yes | — | — |
| `updated_at` | `object` | Yes | — | — |
| `sources` | array of `string` or `null` | No | — | — |
| `processors` | array of [`CollectorProcessor`](#schema-collectorprocessor) or `null` | No | — | — |
| `categories` | array of [`PocCategory`](#schema-poccategory) or `null` | No | — | — |

<a id="schema-validationerror"></a>
#### `ValidationError`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `loc` | array of `string` or `integer` | Yes | — | — |
| `msg` | `string` | Yes | — | — |
| `type` | `string` | Yes | — | — |
| `input` | `object` | No | — | — |
| `ctx` | `object` | No | — | — |

<a id="schema-collectorprocessor"></a>
#### `CollectorProcessor`

A processor a DCO or an RCO collects for (0050).

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `processor_uuid` | `string` | Yes | format: `uuid` | — |
| `legal_name` | `string` | Yes | — | — |
| `is_in_house` | `boolean` | Yes | — | — |
| `status` | `string` | Yes | — | — |

<a id="schema-poccategory"></a>
#### `PocCategory`

A category an HR PoC runs activities in (0052).

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `category_uuid` | `string` | Yes | format: `uuid` | — |
| `category_code` | `string` | Yes | — | — |
| `name` | `string` | Yes | — | — |
| `status` | `string` | Yes | — | — |

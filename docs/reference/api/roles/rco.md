# Research Collection Owner (`rco`)

## What this role can do

Navigation returned after sign-in: `dashboard`, `analytics`, `projects`, `sites`, `sources`, `links`, `consents`, `exports`, `imports`, `collections`, `delegate`, `retention-actions`, `tickets`, `training`, `notifications`, `profile`.

## Resource access

| Resource | Read | Write | Scope | What the scope means |
|---|---:|---:|---|---|
| `analytics` | Yes | No | `scoped` | Assigned project/organisational rows |
| `analytics_setting` | No | No | `none` | Denied |
| `approval` | Yes | No | `scoped` | Assigned project/organisational rows |
| `asset` | Yes | No | `scoped` | Assigned project/organisational rows |
| `audit` | No | No | `none` | Denied |
| `audit_report` | No | No | `none` | Denied |
| `breach` | No | No | `none` | Denied |
| `breach_settings` | No | No | `none` | Denied |
| `breach_ticket` | Yes | Yes | `own` | Own or addressed rows |
| `collection` | Yes | No | `scoped` | Assigned project/organisational rows |
| `consent` | Yes | No | `scoped` | Assigned project/organisational rows |
| `data_source` | Yes | Yes | `all` | All rows |
| `datavault_connection` | No | No | `none` | Denied |
| `employee_check` | No | No | `none` | Denied |
| `export` | Yes | Yes | `scoped` | Assigned project/organisational rows |
| `health_report` | No | No | `none` | Denied |
| `hr_category` | No | No | `none` | Denied |
| `import` | Yes | Yes | `scoped` | Assigned project/organisational rows |
| `legal_hold` | No | No | `none` | Denied |
| `link` | Yes | Yes | `scoped` | Assigned project/organisational rows |
| `me` | No | No | `none` | Denied |
| `message_template` | No | No | `none` | Denied |
| `monitoring` | No | No | `none` | Denied |
| `notice` | Yes | No | `scoped` | Assigned project/organisational rows |
| `notice_template` | No | No | `none` | Denied |
| `portal_address` | No | No | `none` | Denied |
| `processor` | Yes | No | `all` | All rows |
| `project` | Yes | Yes | `scoped` | Assigned project/organisational rows |
| `purpose` | Yes | No | `all` | All rows |
| `report` | Yes | Yes | `scoped` | Assigned project/organisational rows |
| `restricted_country` | No | No | `none` | Denied |
| `retention` | No | No | `none` | Denied |
| `retention_action` | Yes | Yes | `own` | Own or addressed rows |
| `retention_setting` | No | No | `none` | Denied |
| `rights_request` | No | No | `none` | Denied |
| `site` | Yes | Yes | `scoped` | Assigned project/organisational rows |
| `ticket` | Yes | Yes | `own` | Own or addressed rows |
| `user` | No | No | `none` | Denied |

## Enforcement notes

- A missing grant is a denial.
- Scope is applied in the database query, not after rows are loaded.
- `write: yes` permits writes to the resource in principle; individual routes and state machines may impose stricter rules.
- A row outside the caller's scope returns 404; a visible but forbidden action returns 403.
- Every staff role requires MFA by default.

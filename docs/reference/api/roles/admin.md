# Administrator (`admin`)

## What this role can do

Navigation returned after sign-in: `dashboard`, `analytics`, `users`, `messages`, `processors`, `sources`, `requests`, `breach-settings`, `datavault`, `employee-check`, `portal-address`, `monitoring`, `audit`, `delegate`, `retention-actions`, `tickets`, `training`, `notifications`, `profile`.

## Resource access

| Resource | Read | Write | Scope | What the scope means |
|---|---:|---:|---|---|
| `analytics` | No | No | `none` | Denied |
| `analytics_setting` | Yes | Yes | `all` | All rows |
| `approval` | No | No | `none` | Denied |
| `asset` | No | No | `none` | Denied |
| `audit` | Yes | No | `all` | All rows |
| `audit_report` | Yes | No | `all` | All rows |
| `breach` | No | No | `none` | Denied |
| `breach_settings` | Yes | Yes | `all` | All rows |
| `breach_ticket` | Yes | Yes | `own` | Own or addressed rows |
| `collection` | No | No | `none` | Denied |
| `consent` | No | No | `none` | Denied |
| `data_source` | Yes | Yes | `all` | All rows |
| `datavault_connection` | Yes | Yes | `all` | All rows |
| `employee_check` | Yes | Yes | `all` | All rows |
| `export` | No | No | `none` | Denied |
| `health_report` | Yes | No | `all` | All rows |
| `hr_category` | Yes | No | `all` | All rows |
| `import` | No | No | `none` | Denied |
| `legal_hold` | No | No | `none` | Denied |
| `link` | No | No | `none` | Denied |
| `me` | No | No | `none` | Denied |
| `message_template` | Yes | Yes | `all` | All rows |
| `monitoring` | Yes | Yes | `all` | All rows |
| `notice` | No | No | `none` | Denied |
| `notice_template` | No | No | `none` | Denied |
| `portal_address` | Yes | Yes | `all` | All rows |
| `processor` | Yes | Yes | `all` | All rows |
| `project` | No | No | `none` | Denied |
| `purpose` | Yes | No | `all` | All rows |
| `report` | Yes | Yes | `all` | All rows |
| `restricted_country` | Yes | No | `all` | All rows |
| `retention` | No | No | `none` | Denied |
| `retention_action` | Yes | Yes | `own` | Own or addressed rows |
| `retention_setting` | Yes | Yes | `all` | All rows |
| `rights_request` | Yes | Yes | `scoped` | Assigned project/organisational rows |
| `site` | No | No | `none` | Denied |
| `ticket` | Yes | Yes | `own` | Own or addressed rows |
| `user` | Yes | Yes | `all` | All rows |

## Enforcement notes

- A missing grant is a denial.
- Scope is applied in the database query, not after rows are loaded.
- `write: yes` permits writes to the resource in principle; individual routes and state machines may impose stricter rules.
- A row outside the caller's scope returns 404; a visible but forbidden action returns 403.
- Every staff role requires MFA by default.

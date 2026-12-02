# Management (`management`)

## What this role can do

Navigation returned after sign-in: `analytics`, `tickets`, `training`, `notifications`, `profile`.

## Resource access

| Resource | Read | Write | Scope | What the scope means |
|---|---:|---:|---|---|
| `analytics` | Yes | No | `all` | All rows |
| `analytics_setting` | Yes | No | `all` | All rows |
| `approval` | No | No | `none` | Denied |
| `asset` | No | No | `none` | Denied |
| `audit` | No | No | `none` | Denied |
| `audit_report` | No | No | `none` | Denied |
| `breach` | No | No | `none` | Denied |
| `breach_settings` | No | No | `none` | Denied |
| `breach_ticket` | Yes | Yes | `own` | Own or addressed rows |
| `collection` | No | No | `none` | Denied |
| `consent` | No | No | `none` | Denied |
| `data_source` | No | No | `none` | Denied |
| `datavault_connection` | No | No | `none` | Denied |
| `employee_check` | No | No | `none` | Denied |
| `export` | No | No | `none` | Denied |
| `health_report` | No | No | `none` | Denied |
| `hr_category` | No | No | `none` | Denied |
| `import` | No | No | `none` | Denied |
| `legal_hold` | No | No | `none` | Denied |
| `link` | No | No | `none` | Denied |
| `me` | No | No | `none` | Denied |
| `message_template` | No | No | `none` | Denied |
| `monitoring` | No | No | `none` | Denied |
| `notice` | No | No | `none` | Denied |
| `notice_template` | No | No | `none` | Denied |
| `portal_address` | No | No | `none` | Denied |
| `processor` | No | No | `none` | Denied |
| `project` | No | No | `none` | Denied |
| `purpose` | No | No | `none` | Denied |
| `report` | Yes | Yes | `all` | All rows |
| `restricted_country` | No | No | `none` | Denied |
| `retention` | No | No | `none` | Denied |
| `retention_action` | No | No | `none` | Denied |
| `retention_setting` | No | No | `none` | Denied |
| `rights_request` | No | No | `none` | Denied |
| `site` | No | No | `none` | Denied |
| `ticket` | Yes | Yes | `own` | Own or addressed rows |
| `user` | No | No | `none` | Denied |

## Enforcement notes

- A missing grant is a denial.
- Scope is applied in the database query, not after rows are loaded.
- `write: yes` permits writes to the resource in principle; individual routes and state machines may impose stricter rules.
- A row outside the caller's scope returns 404; a visible but forbidden action returns 403.
- Every staff role requires MFA by default.

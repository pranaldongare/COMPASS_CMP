# Data Protection Officer (`dpo`)

## What this role can do

Navigation returned after sign-in: `dashboard`, `analytics`, `projects`, `approvals`, `notices`, `purposes`, `sites`, `collections`, `processors`, `sources`, `consents`, `links`, `exports`, `imports`, `requests`, `breaches`, `breach-settings`, `retention`, `audit`, `users`, `messages`, `delegate`, `retention-actions`, `tickets`, `training`, `notifications`, `profile`.

## Resource access

| Resource | Read | Write | Scope | What the scope means |
|---|---:|---:|---|---|
| `analytics` | Yes | No | `all` | All rows |
| `analytics_setting` | Yes | No | `all` | All rows |
| `approval` | Yes | No | `all` | All rows |
| `asset` | Yes | No | `all` | All rows |
| `audit` | Yes | No | `all` | All rows |
| `audit_report` | Yes | No | `all` | All rows |
| `breach` | Yes | Yes | `all` | All rows |
| `breach_settings` | Yes | Yes | `all` | All rows |
| `breach_ticket` | Yes | Yes | `own` | Own or addressed rows |
| `collection` | Yes | No | `all` | All rows |
| `consent` | Yes | No | `all` | All rows |
| `data_source` | Yes | Yes | `all` | All rows |
| `datavault_connection` | No | No | `none` | Denied |
| `employee_check` | No | No | `none` | Denied |
| `export` | Yes | Yes | `all` | All rows |
| `health_report` | No | No | `none` | Denied |
| `hr_category` | No | No | `none` | Denied |
| `import` | Yes | Yes | `all` | All rows |
| `legal_hold` | Yes | Yes | `all` | All rows |
| `link` | Yes | Yes | `all` | All rows |
| `me` | No | No | `none` | Denied |
| `message_template` | Yes | Yes | `all` | All rows |
| `monitoring` | No | No | `none` | Denied |
| `notice` | Yes | Yes | `all` | All rows |
| `notice_template` | Yes | Yes | `all` | All rows |
| `portal_address` | No | No | `none` | Denied |
| `processor` | Yes | Yes | `all` | All rows |
| `project` | Yes | Yes | `all` | All rows |
| `purpose` | Yes | Yes | `all` | All rows |
| `report` | Yes | Yes | `all` | All rows |
| `restricted_country` | Yes | Yes | `all` | All rows |
| `retention` | Yes | Yes | `all` | All rows |
| `retention_action` | Yes | Yes | `own` | Own or addressed rows |
| `retention_setting` | Yes | Yes | `all` | All rows |
| `rights_request` | Yes | Yes | `all` | All rows |
| `site` | Yes | Yes | `all` | All rows |
| `ticket` | Yes | Yes | `own` | Own or addressed rows |
| `user` | Yes | No | `all` | All rows |

## Enforcement notes

- A missing grant is a denial.
- Scope is applied in the database query, not after rows are loaded.
- `write: yes` permits writes to the resource in principle; individual routes and state machines may impose stricter rules.
- A row outside the caller's scope returns 404; a visible but forbidden action returns 403.
- Every staff role requires MFA by default.

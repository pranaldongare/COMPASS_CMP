# API documentation

Reference for **473 operations over 413 paths**, grouped by OpenAPI module/tag.

## How to read an endpoint

Every endpoint uses the requested order:

1. **API** — method, path, operation ID, access and behavior.
2. **Validation** — path/query/header/cookie parameters and constraints.
3. **Payload** — request content type, schema and generated shape, when a body exists.
4. **Response** — status codes, content types, schemas and generated shapes.

Generated values are structural examples, not production credentials or semantically valid business records. Service-layer validation can add rules beyond those expressible in OpenAPI.

## Modules

| Module | Operations | File |
|---|---:|---|
| Analytics | 8 | [`modules/analytics/api.md`](modules/analytics/api.md) |
| Audit | 7 | [`modules/audit/api.md`](modules/audit/api.md) |
| Auth | 16 | [`modules/auth/api.md`](modules/auth/api.md) |
| Breach Notices | 3 | [`modules/breach_notices/api.md`](modules/breach_notices/api.md) |
| Breach Settings | 7 | [`modules/breach_settings/api.md`](modules/breach_settings/api.md) |
| Breach Tickets | 7 | [`modules/breach_tickets/api.md`](modules/breach_tickets/api.md) |
| Breaches | 58 | [`modules/breaches/api.md`](modules/breaches/api.md) |
| Consent | 17 | [`modules/consent/api.md`](modules/consent/api.md) |
| Cross-Border Transfers | 3 | [`modules/cross_border_transfers/api.md`](modules/cross_border_transfers/api.md) |
| Dashboard | 3 | [`modules/dashboard/api.md`](modules/dashboard/api.md) |
| Datavault | 7 | [`modules/datavault/api.md`](modules/datavault/api.md) |
| Delegations | 6 | [`modules/delegations/api.md`](modules/delegations/api.md) |
| Employee-Check | 5 | [`modules/employee_check/api.md`](modules/employee_check/api.md) |
| Exchange | 20 | [`modules/exchange/api.md`](modules/exchange/api.md) |
| Holder Tickets | 10 | [`modules/holder_tickets/api.md`](modules/holder_tickets/api.md) |
| Hr | 13 | [`modules/hr/api.md`](modules/hr/api.md) |
| Incident Reports | 2 | [`modules/incident_reports/api.md`](modules/incident_reports/api.md) |
| Legal Holds | 3 | [`modules/legal_holds/api.md`](modules/legal_holds/api.md) |
| Me | 30 | [`modules/me/api.md`](modules/me/api.md) |
| Messages | 6 | [`modules/messages/api.md`](modules/messages/api.md) |
| Monitoring | 2 | [`modules/monitoring/api.md`](modules/monitoring/api.md) |
| Notice Templates | 20 | [`modules/notice_templates/api.md`](modules/notice_templates/api.md) |
| Notices | 27 | [`modules/notices/api.md`](modules/notices/api.md) |
| Offices | 1 | [`modules/offices/api.md`](modules/offices/api.md) |
| Portal Address | 2 | [`modules/portal_address/api.md`](modules/portal_address/api.md) |
| Projects | 27 | [`modules/projects/api.md`](modules/projects/api.md) |
| Public Consent | 9 | [`modules/public_consent/api.md`](modules/public_consent/api.md) |
| Public Information | 10 | [`modules/public_information/api.md`](modules/public_information/api.md) |
| Registry | 31 | [`modules/registry/api.md`](modules/registry/api.md) |
| Reports | 9 | [`modules/reports/api.md`](modules/reports/api.md) |
| Retention | 16 | [`modules/retention/api.md`](modules/retention/api.md) |
| Retention Links | 7 | [`modules/retention_links/api.md`](modules/retention_links/api.md) |
| Rights | 54 | [`modules/rights/api.md`](modules/rights/api.md) |
| System | 5 | [`modules/system/api.md`](modules/system/api.md) |
| Tickets | 6 | [`modules/tickets/api.md`](modules/tickets/api.md) |
| Users | 16 | [`modules/users/api.md`](modules/users/api.md) |

## Roles

See [`roles/README.md`](roles/README.md) for all eight roles, their read/write permissions, row scope, navigation, and enforcement notes.

## Source and regeneration

- API source: `backend/api/openapi.json`
- Role source: `backend/api/src/cmp/core/permissions.py`
- Regenerate: `python3 docs/tools/generate-api-docs.py`

Do not hand-edit generated module or role files; update the API schema or permission matrix and regenerate.

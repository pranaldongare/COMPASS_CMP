# Monitoring API

Generated from `backend/api/openapi.json`. **2 operations.**

For each operation the information is deliberately ordered as **API → Validation → Payload → Response**.

## Contents

1. [`GET /monitoring`](#1_get_monitoring)
2. [`POST /monitoring/token`](#2_post_monitoring_token)

<a id="1_get_monitoring"></a>
## 1. `GET /monitoring` — Is monitoring sign-in set up

### API

- **Operation ID:** `monitoring_status_monitoring_get`
- **Access:** Role-controlled `monitoring` operation. See [`../../roles/README.md`](../../roles/README.md).

### Validation

No path, query, header, or cookie parameters are declared for this operation.

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`MonitoringOut`](#schema-monitoringout) |

**Example `200` `application/json` response:**

```json
{
  "enabled": true
}
```

<a id="2_post_monitoring_token"></a>
## 2. `POST /monitoring/token` — Open Grafana: a one-minute token for this administrator

### API

- **Operation ID:** `monitoring_open_monitoring_token_post`
- **Access:** Role-controlled `monitoring` operation. See [`../../roles/README.md`](../../roles/README.md).

### Validation

No path, query, header, or cookie parameters are declared for this operation.

### Payload

No request body.

### Response

| Status | Description | Content type | Schema |
|---:|---|---|---|
| `200` | Successful Response | `application/json` | [`MonitoringTokenOut`](#schema-monitoringtokenout) |

**Example `200` `application/json` response:**

```json
{
  "url": "string",
  "expires_at": "2026-09-17T12:00:00Z"
}
```

# Referenced schemas

<a id="schema-monitoringout"></a>
#### `MonitoringOut`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `enabled` | `boolean` | Yes | — | — |

<a id="schema-monitoringtokenout"></a>
#### `MonitoringTokenOut`

| Field | Type | Required | Validation | Description |
|---|---|---:|---|---|
| `url` | `string` | Yes | — | — |
| `expires_at` | `string` | Yes | format: `date-time` | — |

# Database failover

SPARC runs against a PostgreSQL primary and a streaming replica. A failover
tool (Patroni, repmgr or pg_auto_failover) promotes the replica when the
primary fails. SPARC follows whichever server accepts writes; it never promotes
a server itself.

## What SPARC does

| State | Reads | Writes | `/ready` |
|---|---|---|---|
| Primary up | primary | primary | ready |
| Primary down, replica not yet promoted | **replica** | refused at once: 503, `code: read_only`, "The platform is read-only for a moment…" | ready, `postgresql` detail "read-only: no server accepts writes" |
| Replica promoted | new primary | new primary, **no restart** | ready |
| Both down | refused, 503 `database_unavailable` | refused | not ready |

- **Writes follow the primary.** Every connection asks libpq for
  `target_session_attrs=read-write` across all of `POSTGRES_HOSTS`, so only a
  server that accepts writes is used. When the failover tool promotes the
  replica, the next connections reach it.
- **Read-only in the gap.** Once no server accepts writes, writes are refused
  straight away instead of each waiting out the pool timeout. Reads, sign-in
  (sessions are in Redis) and most pages keep working. Every
  `DB_FAILOVER_CHECK_S` (5 s) one request checks again for a writable server.
- **Connections left over from a dead primary** are discarded and replaced on
  first use, so they cost no request an error.
- **A server that stops accepting writes under open connections** (an old
  primary the tool demoted) refuses the write; SPARC replaces its pool, and
  writes resume on the new primary.
- **Background tasks** (emails, texts, notifications) retry on
  `DatabaseUnavailable`, so a failover delays them, nothing more.
- **`/ready` stays ready while read-only.** Taking every API server out of
  the load balancer would turn read-only into down.

## Settings (`/etc/compass/api.env`)

| Setting | Value |
|---|---|
| `POSTGRES_HOSTS` | Every server, `db1.sparc.internal:5432,db2.sparc.internal:5432`. Replaces `POSTGRES_HOST` and `POSTGRES_PORT` |
| `DB_READ_ONLY_FALLBACK` | `true` (default): read from the replica while no server accepts writes. `false`: refuse everything until one does |
| `DB_FAILOVER_CHECK_S` | `5`: how often, while read-only, to look for a writable server |
| `DB_CONNECT_TIMEOUT_S` | `3`: how long one server has before the next is tried |

The API, the Celery workers and beat, Alembic and the scripts all read the same
settings. Migrations always run on the primary.

## Setting up the failover tool

SPARC needs the tool to do three things:

1. **Promote the replica** when the primary is gone. Patroni with etcd (three
   etcd members, so a network split cannot elect two primaries) is the usual
   choice.
2. **Stop the old primary taking writes** when it comes back: Patroni demotes
   it and rejoins it as a replica (`pg_rewind`). Never start a failed primary
   by hand as a primary.
3. **Keep the `cmp_app` role identical** on both servers. Roles replicate, so
   this holds unless someone creates roles on the replica.

`pg_hba.conf` on both servers must allow the API and worker servers.

## How much can be lost

Streaming replication is asynchronous by default: a failover can lose the last
transactions the primary committed before the replica received them (the
replication lag, usually under a second; Grafana's "Replication lag" panel, alert
`PostgresReplicationLag`). Consents and audit entries in that window would be
gone. For no loss, turn on synchronous replication (Patroni
`synchronous_mode: true`); each write then waits for the replica, and with
only two servers, writes stop if the replica is down
(`synchronous_mode_strict`) or fall back to asynchronous (the default).

The audit hash chain stays consistent across a failover: it continues from the
last entry the new primary holds.

## Drill

Run on staging before go-live, and after each change to the database servers:

1. Stop the primary: `pg_ctl stop -m immediate`, or `patronictl` to simulate
   a crash. Within a second SPARC reads from the replica; a change shows the
   read-only message; `/ready` reports read-only.
2. Let the tool promote the replica (or `patronictl failover`). Within
   `DB_FAILOVER_CHECK_S` changes save again, with no restart.
3. Bring the old primary back as a replica, and check the API log for
   `db.read_only`, `db.writable_again` and, if it happened, `db.pool.recycled`.

This was drilled on 2026-12-20 against PostgreSQL 16 with a streaming replica:
reads moved to the replica in 0.02 s, writes were refused in under 1 ms while
read-only, and writes resumed about 2 s after promotion, with no restart.

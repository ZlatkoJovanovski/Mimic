# ADR 011: Database tests in Node with better-sqlite3

## Status

Accepted, 2026-11-10

## Context

Database tests need real SQL, including FTS5 full-text search, without running on a device.

## Decision

Node-side database tests use better-sqlite3 with `drizzle-orm/better-sqlite3`. They run the same generated SQL migrations as the device. If better-sqlite3 cannot be installed on Windows, the planned fallback is sql.js, which requires a check for FTS5 support first.

## Consequences

Jest tests exercise real SQL, including FTS5. Tests and devices share the same migrations, so schema drift shows up in tests.

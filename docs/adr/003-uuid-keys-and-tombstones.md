# ADR 003: UUID primary keys, updated_at and tombstones

## Status

Accepted, 2026-11-10

## Context

Imported backups from different devices must merge safely, and a future sync feature must work without rewriting the schema. Numeric auto-increment keys cannot be merged across devices, and hard deletes cannot be replicated.

## Decision

Every user table uses a UUID v4 text primary key and an `updated_at` timestamp in milliseconds. Top-level entities also carry a `deleted_at` tombstone instead of being removed from the database.

## Consequences

Import can merge rows from different devices, and newer rows can win on conflict. Future sync can use the same columns without a schema rewrite. Lists must exclude rows that have a tombstone.

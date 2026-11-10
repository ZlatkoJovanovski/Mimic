# ADR 001: Two SQLite databases

## Status

Accepted, 2026-11-10

## Context

Rules reference content (the SRD) is fixed for each release, while user data such as characters, inventory and notes must survive content updates. Seeding the reference content on first run would make cold start slower.

## Decision

Use two SQLite files. `srd.db` is read-only, prebuilt, and shipped as an asset. `mimic.db` holds user data and is managed with Drizzle migrations. Nothing is seeded at first run.

## Consequences

The SRD can be replaced wholesale on update without touching user data. Cold start is instant because no seeding happens. The SRD file must be built as a separate step (see ADR 009).

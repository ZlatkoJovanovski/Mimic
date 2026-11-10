# ADR 009: Vendored SRD data and a prebuilt srd.db

## Status

Accepted, 2026-11-10

## Context

Builds must be reproducible and work offline. The upstream 5e-database JSON has schema quirks that must be normalized before use.

## Decision

The 5e-database JSON is vendored at a pinned commit into `data/5e-database/`. Pure normalization functions convert it, and `scripts/srd/build-srd.ts` (run with tsx and better-sqlite3) builds `assets/db/srd.db`. `srd.db` is committed to git. The app does not need the build script at runtime.

## Consequences

Builds are reproducible and work offline. The committed binary asset is rebuilt only when `SRD_DB_VERSION` is bumped. The app has no runtime dependency on the build script.

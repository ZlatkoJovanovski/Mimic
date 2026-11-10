# ADR 010: Versioned JSON backups

## Status

Accepted, 2026-11-10

## Context

Backups must be portable, survive schema changes, and use the same format that future sync is planned to use. Raw database files tie a backup to one schema version.

## Decision

Backups are versioned JSON files (`.mimic.json`) validated with Zod, not raw database files. Import validates the file, then runs it through a chain of `formatVersion` upgraders.

## Consequences

Backup files are portable and diffable, and they survive schema changes through the upgrader chain. Import must validate and upgrade data before anything is written.

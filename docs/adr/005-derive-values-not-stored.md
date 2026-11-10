# ADR 005: Derived values are computed, not stored

## Status

Accepted, 2026-11-10

## Context

Character sheet numbers depend on many inputs, including abilities, classes, items, choices and modifiers. Stored derived values can drift out of date when any input changes.

## Decision

Derived values are never stored. The app stores inputs and choices, and computes the sheet with `deriveCharacter(snapshot, lookups)`.

## Consequences

There is no stale data and only one source of truth. The sheet is recomputed on each load, so the sheet loader must fetch the reference records it needs in batches.

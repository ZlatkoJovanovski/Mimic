# ADR 002: User data references content by ContentRef

## Status

Accepted, 2026-11-10

## Context

User data (characters, spells, inventory) must point to rules content. The SRD database is rebuilt from upstream data, so numeric row ids can change between builds. Homebrew content must be referenced in the same way.

## Decision

User data references SRD content by its stable 5e-database `index` slug in the string form `ContentRef`, for example `"srd:fireball"`, or `"hb:<uuid>"` for homebrew. Numeric ids are never used for references.

## Consequences

References survive SRD rebuilds, and SRD and homebrew content share one reference type. A reference can point to content that a later SRD build removed. The resolver returns a missing result, and the UI shows an unknown item instead of crashing.

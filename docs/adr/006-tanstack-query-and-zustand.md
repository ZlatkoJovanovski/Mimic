# ADR 006: TanStack Query for server state, Zustand for UI state

## Status

Accepted, 2026-11-10

## Context

The app has two kinds of state: data loaded from the database, and ephemeral UI state. Contributors need one data access pattern to follow, and quick actions such as HP changes need optimistic updates.

## Decision

Server state goes through TanStack Query, which wraps repository functions, with explicit invalidation. Zustand holds only ephemeral UI state, wizard drafts and settings. `useLiveQuery` is not used.

## Consequences

There is one pattern for data access. Optimistic updates are possible for quick actions such as HP changes. Each mutation must name the query keys it invalidates.

# ADR 004: Pure rules engine in src/rules

## Status

Accepted, 2026-11-10

## Context

The 5e rules are the core of the app and must be testable on their own. The rules also need to be easy to explain in documentation.

## Decision

Rules logic is pure TypeScript under `src/rules`. It must not import `react`, `react-native`, `expo-*`, `@/db`, or `@/stores`. An ESLint `no-restricted-imports` rule enforces this.

## Consequences

Rules run in Node tests without a device. A violation of the boundary fails lint. Rules code cannot read storage or UI state directly, so callers pass in every input.

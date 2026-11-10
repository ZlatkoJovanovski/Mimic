# ADR 007: StyleSheet with theme tokens; NativeWind removed

## Status

Accepted, 2026-11-10

## Context

NativeWind and Tailwind were installed but never configured. Their babel, metro and CSS configuration adds risk on React Native 0.88 with Reanimated 4 and the React Compiler.

## Decision

Styling uses `StyleSheet` with theme tokens read through `useTheme()`. NativeWind and Tailwind are removed.

## Consequences

The babel, metro and CSS configuration risk is removed. Plain StyleSheet means fewer moving parts for contributors. Components take their colors and spacing from theme tokens rather than utility class names.

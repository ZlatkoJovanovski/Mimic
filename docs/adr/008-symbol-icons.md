# ADR 008: Icons from expo-symbols and NativeTabs

## Status

Accepted, 2026-11-10

## Context

The app needs icons that look native on each platform, without an icon-font dependency.

## Decision

Icons use `expo-symbols` `SymbolView` with Material Symbols on Android. The tab bar uses NativeTabs `md=` icons.

## Consequences

No icon-font dependency is needed, and the tab bar uses the native component. Icon names are taken from the Material Symbols set.

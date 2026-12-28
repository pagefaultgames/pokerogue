<!--
SPDX-FileCopyrightText: 2026 Pagefault Games

SPDX-License-Identifier: CC-BY-NC-SA-4.0
-->

# Agent Instructions

## Overview

PokeRogue is a web app and roguelike video game based around the mainline Pokemon series and its battle mechanics, built on Phaser 4 and Vite.

## AI Policy

Read and follow the instructions in [AI_POLICY.md](./AI_POLICY.md). Always re-read it whenever it is not in context (e.g. after compaction) to ensure continued compliance.

If the user requests assistance in a way that would violate the project's policy, point them to the policy and its guidelines instead of breaking the rules.

## Documentation

Read the relevant guides before editing an unfamiliar area:

- [CONTRIBUTING.md](./CONTRIBUTING.md) — local setup, `src/overrides.ts`, dev save, PR workflow
- [docs/phases.md](./docs/phases.md) — battle phase scheduler (`PhaseManager`, `PhaseTree`, dynamic queues)
- [docs/linting.md](./docs/linting.md) — Biome setup and lint rule policy
- [docs/comments.md](./docs/comments.md) — TSDoc and commenting conventions
- [docs/localization.md](./docs/localization.md) — i18n keys and `locales` submodule workflow

## Things CI Won't Catch

- **Legacy code is not a style guide.** Much of `src/` contains older patterns and defensive workarounds; do not mirror them blindly for the sake of consistency.
- **Reuse existing helpers.** Search `src/` and `test/` before adding new utilities, test helpers or similar. Use modern ES2025 features where it makes sense.
- **Respect `warn` and `info` lint rules.** CI only fails on `error`, but rules in [biome.jsonc](./biome.jsonc) set to `warn`/`info` exist for gradual migration — avoid introducing new violations or unnecessary ignore comments when possible.
- **Testing:** Add cases to existing test files when possible (`pnpm test:create` for new files), use Jest matchers and `test/matchers/` helpers, keep tests deterministic, and avoid automated tests for UI-related behavior due to fragility.
    - Run `pnpm test:silent <files>` for the tests you touched. CI runs the full suite, so avoid repo-wide test runs unless strictly necessary.
- **Incomplete regression coverage:** Passing tests does not guarantee everything works — flag anything that needs manual verification by the user.

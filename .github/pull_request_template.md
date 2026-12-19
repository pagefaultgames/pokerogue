<!--
Thank you for contributing to PokéRogue! These comment blocks can be removed once you're done reading them.

- PR workflow & title format (enforced by CI): https://github.com/pagefaultgames/pokerogue/blob/beta/CONTRIBUTING.md#-submitting-a-pull-request
- AI usage rules (you must write this PR description yourself): https://github.com/pagefaultgames/pokerogue/blob/beta/AI_POLICY.md
-->

## What are the changes the user will see?
<!--
Briefly summarize the user-facing changes this PR makes (used for auto-generated changelogs). Leave blank or write "N/A" if there are none.
Put any extra details below the cutoff.
-->

<!-- ## Changelog cutoff (DO NOT REMOVE/EDIT) -->

## Why am I making these changes?
<!--
Explain the motivation objectively and link related issues, PRs, or discussions.
Use "Fixes #<issue>" to auto-close a GitHub issue on merge.
-->

## What are the changes from a developer perspective?
<!--
Summarize the implementation changes, affected files/systems, and rationale.
Don't narrate the diff - focus on the high-level changes and reasoning behind them, and assume reviewers will look at the code for specifics.
-->

## Screenshots/Videos
<!--
For visual/UI/locale changes, attach before/after screenshots or videos inside collapsible blocks:

<details><summary>Before</summary>

[before screenshot here]

</details>
<details><summary>After</summary>

[after screenshot here]

</details>
-->

## How were these changes verified?
<!--
Describe how you verified your changes work (manual testing, automated tests added/run, etc.) so that reviewers don't have to figure it out themselves.
Include any `src/overrides.ts` settings or reproduction steps if a reviewer needs to test locally.
-->

## Checklist
<!--
Mark incomplete PRs as drafts until these items are met. Strike out inapplicable items with `~` or delete them as needed.
-->

- The PR content is correctly formatted:
  - [ ] **I'm targeting the right branch** (typically `beta`or `hotfix-*`)
  - [ ] **The current branch is not named `beta`, `main` or the name of another long-lived feature branch**
  - [ ] I have provided a clear explanation of the changes within the PR description
  - [ ] The PR title matches the Conventional Commits format (as described in [CONTRIBUTING.md](https://github.com/pagefaultgames/pokerogue/blob/beta/CONTRIBUTING.md#pr-title-format))
- [ ] The PR is self-contained and cannot be split into smaller PRs
- [ ] There is no significant overlap with another open PR
- The PR has been confirmed to work correctly:
  - [ ] I have tested the changes manually
  - [ ] The full automated test suite still passes (check CI results)
  - [ ] I have created new automated tests (`pnpm test:create`) or updated existing tests related to the PR's changes if necessary
- [ ] I have provided screenshots/videos of the changes (if applicable)
  - [ ] I have made sure that any UI changes work for both the default and legacy UI themes (if applicable)

Are there any localization additions or changes? If so:
- [ ] I have created an associated PR on the [locales](https://github.com/pagefaultgames/pokerogue-locales) repository
  - If so, include a link to the PR here: _____
- [ ] I have contacted the Translation Team on Discord for proofreading/translation (contacting the devs in #pokerogue-dev is sufficient, we can then forward the PR to the TL team)

Does this require any additions or changes to in-game assets? If so:
- [ ] I have created an associated PR on the [assets](https://github.com/pagefaultgames/pokerogue-assets) repository
  - If so, include a link to the PR here: _____


<!--
If you used any AI assistance in the making of this PR, you *must* uncomment the section below and describe the extent of your usage.
(We don't care which models you used, just how you used AI in the making of your PR.)

You must still write this PR description yourself (do **not** use AI to generate it).
See https://github.com/pagefaultgames/pokerogue/blob/beta/AI_POLICY.md for our full AI policy.
-->
<!--
## AI Assistance Disclosure
Description goes here.
-->

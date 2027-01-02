<!--
Thank you for contributing to PokéRogue!
Open-source contributions like yours help keep this project going.

These comment blocks can be removed once you're done reading them.
-->

<!--
PR titles must follow Conventional Commits and be under 72 chars (e.g. `fix(move): Future Sight no longer crashes`).
See https://github.com/pagefaultgames/pokerogue/blob/beta/CONTRIBUTING.md#pr-title-format for a full list of allowed prefixes and scopes.
-->

## What are the changes the user will see?
<!--
Briefly summarize the **user-facing** changes this PR makes (used for auto-generated changelogs). Leave blank or write "N/A" if there are none (e.g. refactors).
Put any extra details below the cutoff.
-->

<!-- ## Changelog cutoff (DO NOT REMOVE/EDIT) -->

## Why am I making these changes?
<!--
Explain the motivation behind the change objectively - what was broken, didn't work, etc?
Link any related issues, PRs, or discussions.
Use "Fixes #<issue>" to auto-close a GitHub issue on merge, if applicable.
-->

## What are the changes from a developer perspective?
<!--
Give an overview of the dev-facing changes made.
Don't narrate the diff: focus on high-level changes, non-obvious design choices, and rationale; reviewers will read the code for specifics.

This will naturally vary in length with change complexity; a tiny bugfix can be a sentence or two ("Inverted the conditional and added regression tests") while a bigger feature might warrant a few paragraphs.
(Summarizing the changes yourself is also a good way to demonstrate understanding, as it happensal.)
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
Describe how you verified your changes work (manual testing, automated tests added/run, etc.) so reviewers don't have to figure it out themselves.
Include any `src/overrides.ts` settings or reproduction steps if a reviewer needs to test locally.
-->

## Checklist
<!--
Mark incomplete PRs as drafts until these items are met.
Delete inapplicable bullets as needed.
-->

- The PR content is correctly formatted:
  - [ ] **I'm targeting the right branch** (typically `beta` or `hotfix-*`)
  - [ ] **The current branch is not named `beta`, `main` or the name of another long-lived feature branch**
  - [ ] I have provided a clear explanation of the changes within the PR description
- [ ] The PR is self-contained and cannot be split into smaller PRs
- [ ] There is no significant overlap with another open PR
- The PR has been confirmed to work correctly:
  - [ ] I have tested the changes manually
  - [ ] I have created new automated tests (`pnpm test:create`) or updated existing tests related to the PR's changes (if applicable)
- [ ] I have provided screenshots/videos of the changes (if applicable)
  - [ ] I have made sure that any UI changes work for both the default and legacy UI themes (if applicable)
- [ ] Associated [locales](https://github.com/pagefaultgames/pokerogue-locales) PR (if applicable): _____
- [ ] Associated [assets](https://github.com/pagefaultgames/pokerogue-assets) PR (if applicable): _____


<!--
If you used significant AI assistance in the making of this PR, you *must* uncomment the section below and describe the extent of your usage.
(We don't care which models you used, just how you used AI in the making of your PR.)

You must still write this PR description yourself (do **not** use AI to generate it).
See https://github.com/pagefaultgames/pokerogue/blob/beta/AI_POLICY.md for our full AI policy.
-->
<!--
## AI Assistance Disclosure
Description goes here.
-->

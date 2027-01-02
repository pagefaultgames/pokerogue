<!--
SPDX-FileCopyrightText: 2026 Pagefault Games

SPDX-License-Identifier: CC-BY-NC-SA-4.0
-->

# AI Policy

As long as basic courtesy and transparency are maintained, PokéRogue accepts well-made AI-assisted code contributions. \
If you're a responsible person who owns your work and is upfront about where it came from, you're likely already doing what we're asking.

> [!WARNING]
> This policy applies specifically to code contributions.
> In particular, we **do not and will never** accept AI-generated art or music contributions.
>
> We also do not accept machine translations of the game. To contribute translations, you must be fluent in both English and the target language.

## Core Guidelines

In a nutshell, all we ask is that you **take responsibility for what you submit**.

- **Understand what you're doing.** As the author of a change, you are expected to understand it before requesting reviews. You should be able to explain the reasoning behind your changes and how they work, and respond to review feedback and questions yourself.
    - Passing review comments to an AI doesn’t help anyone learn.
- **Verify things yourself.** Passing CI doesn't always prove a change works, since our tests don't cover everything. [Test it yourself](./CONTRIBUTING.md#-testing-your-changes) before asking for review.
- **Keep comms human.** Don't let AI write your messages for you, and don't let it post or reply on your behalf. PRs, issues, review replies and all other textual communications are yours to write and submit[^1]. We like talking to people, not robots.
- **Be transparent.** Disclose any significant AI assistance[^2] and say what it was used for (PRs have an `## AI Assistance Disclosure` section for this, but it extends to other areas as well).

[^1]: Minor edits or proofreading are OK; editing an AI draft or having it re-tone a message isn't. Use common sense.
[^2]: By "significant", we mean things like generating code, reviewing/debugging/investigating code with an AI assistant, etc. Routine tab completion doesn't usually need disclosure. (When in doubt, disclose it.)

These expectations are the same for everyone, maintainers included.

> [!NOTE]
> Unsure about any of this? Ask in [#pokerogue-dev](https://discord.com/channels/1125469663833370665/1176874654015684739)![^3] \
> We'd much rather answer a question than review code nobody can explain.

[^3]: You'll need to join the [community Discord](https://discord.gg/pokerogue) and grab the self-assigned "Development" role in [#select-roles](https://discord.com/channels/1125469663833370665/1194825607738052621) to see the channel.

## Enforcement
We'd love for everyone to get this right every time, and most issues get a friendly reminder first. Repeated or deliberate violations can lead to closed PRs and, in serious cases, losing the ability to contribute altogether.

## References
Our policy was informed and inspired by several other communities' experiences and guidelines, including:

- [Ghostty's AI Policy](https://github.com/ghostty-org/ghostty/blob/main/AI_POLICY.md)
- [LLVM's AI Tool Policy](https://llvm.org/docs/AIToolPolicy.html)
- [CPython's AI Tools Guide](https://devguide.python.org/getting-started/ai-tools/index.html)
- [Godot's Contribution Rules](https://github.com/godotengine/godot-contributing-docs/blob/main/development/contribution_rules.rst)
- [Biome's Contributing Guide](https://github.com/biomejs/biome/blob/main/CONTRIBUTING.md)

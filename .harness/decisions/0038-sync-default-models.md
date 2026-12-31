---
id: 0038
title: cs sync moves only the model IDs of default to the ones the installed cs ships
status: Accepted
date: 2026-12-31
supersedes: none
---

# 0038: cs sync moves only the model IDs of default to the ones the installed cs ships

## Context

A new cs version bumps `OFFICIAL_PROFILE`, but a saved `default` keeps its old models, and creation
inherits from `default` (decision 0015), so new profiles start out stale. `cs reset` fixes that only
by deleting everything else.

## Decision

- `cs sync` writes haiku, sonnet, opus and fable of `default` from `OFFICIAL_PROFILE`. URL, tokens,
  env, other profiles and aliases stay.
- A `default` whose URL is neither empty nor the official endpoint is refused; nothing is written.
- `default` is re-rendered; `~/.claude/settings.json` is written only when `default` is active.
- Output shows `old → new` per changed model. An upgrade never syncs by itself.

> "có lẽ cần 1 lệnh command gì đó để sync default profile nhỉ?" (user, 2026-12-31)
>
> "đồng ý cs sync" (user, 2026-12-31, accepting the proposal above)

## Options considered

| Option               | Consequence                                              |
| -------------------- | -------------------------------------------------------- |
| `cs sync` (chosen)   | Explicit, keeps credentials, no model ID to look up      |
| `cs config` with IDs | Works, but the user must know the new IDs                |
| Sync on upgrade      | Silently changes the model, and so its cost and behavior |

## Consequences

- Easier: one command after an update.
- Harder: a model set on `default` by hand, a dropped `[1m]` included, is overwritten.
- Enforced by: `tests/sync.command.test.ts`.

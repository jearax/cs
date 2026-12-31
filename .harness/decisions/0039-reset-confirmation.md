---
id: 0039
title: cs reset asks for confirmation; --force, -f skips it and is required without a terminal
status: Accepted
date: 2026-12-31
supersedes: none
---

# 0039: cs reset asks for confirmation; --force, -f skips it and is required without a terminal

## Context

`cs reset` deletes every other profile, every alias and the credentials of `default`, with no backup
and, until now, no question.

## Decision

- `cs reset` lists the profiles and aliases that go, then asks; the default answer is no. A no or a
  cancel prints `Aborted.`, exits 0 and changes nothing.
- `--force, -f` skips the question.
- Without a terminal and without `--force` it exits 1 and changes nothing.

> "update cả cs reset nhận flag f|force, không có flag thì command có flow confirm." (user, 2026-12-31)

## Options considered

| Option                             | Consequence                                       |
| ---------------------------------- | ------------------------------------------------- |
| Refuse without a terminal (chosen) | A script fails loudly; same guard as `cs env`     |
| Reset silently without a terminal  | A script that lost its terminal still deletes all |

## Consequences

- Easier: a mistyped reset costs nothing.
- Harder: breaking for scripts that ran a bare `cs reset`; they need `--force`.
- Enforced by: `tests/reset.command.test.ts` ("cs reset confirmation").

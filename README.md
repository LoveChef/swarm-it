![/swarm-it](assets/banner.svg)

# /swarm-it

[![CI](https://github.com/LoveChef/swarm-it/actions/workflows/ci.yml/badge.svg)](https://github.com/LoveChef/swarm-it/actions/workflows/ci.yml)

A [Claude Code](https://code.claude.com/docs) skill that throws a coordinated swarm of agents at one task, makes other agents try to tear the result apart, and reports back like a streamer on their fourth energy drink.

The voice is a joke. The engine is not.

```text
/swarm-it find out why checkout sometimes charges twice
```

> Okay okay okay. Chat, look at this repo. LOOK at it. Eight lanes, hunt mode, 23 agents tops. Full send.

## Install

```bash
git clone https://github.com/LoveChef/swarm-it.git && ./swarm-it/install.sh
```

Start a new Claude Code session and type `/swarm-it`. To update, `git pull` and run the installer again. To remove it, run `./swarm-it/install.sh --uninstall`.

You need a Claude Code version with the `Workflow` tool for the full engine. Without it, the skill runs the same shape with ordinary subagents.

## Three ways to swarm

You describe the task. The skill picks the mode.

| Mode | For | What happens |
|---|---|---|
| **hunt** | Bugs, audits, research | Hunters search from different angles, skeptics try to disprove every finding, a critic sends the next wave where nobody looked |
| **build** | Features, migrations, refactors | Builders work in parallel on files only they own, each lane is reviewed and fixed, an integrator makes it run as one |
| **brawl** | Architecture and hard choices | Each agent argues one approach, judges score them without names, a final call takes the winner and steals the best of the rest |

## Pick your damage

```text
/swarm-it warmup review my last commit
/swarm-it migrate the API from Express to Fastify
/swarm-it max audit the whole payment flow
```

| Size | Lanes | Hunt | Build | Brawl |
|---|---|---|---|---|
| `warmup` | 4 | 6 | 14 | 8 |
| `juiced` (default) | 8 | 23 | 28 | 14 |
| `max` | 16 | 106 | 54 | 24 |

The numbers are the most agents one run can start. **Every agent uses tokens from your plan or API account**, so `max` is exactly as expensive as it sounds. It only runs when you type it.

## Why the results hold up

- **Finding and checking are separate jobs.** Nothing is `confirmed` until an agent that did not find it has tried to refute it. At `max`, it takes two of three.
- **Builders cannot collide.** The engine refuses to start if two lanes claim the same file or directory.
- **Nothing fails quietly.** Dead agents and skipped work come back in a `gaps` list. A finding whose skeptic died is `unverified`, never confirmed.
- **Limits are code.** Agent ceilings live in the engine, and the tests check them against the documented table.
- **It never commits, pushes or deploys on its own.** Typing `/swarm-it` approves the swarm, nothing else.

Agents can still be wrong. Read the diff.

## Development

```text
skills/swarm-it/
├── SKILL.md              how to scout, split, launch and report
├── engine/swarm.js       the orchestration, plain JavaScript
└── references/voice.md   the streamer
```

```bash
node --test tests/*.test.mjs
```

Tests need Node 20 or later. They run the real engine against fake agents, so they are free and take under a second.

## Disclaimer

An unofficial fan parody. Not affiliated with, sponsored by or endorsed by xQc or Anthropic. The skill copies an energy, not a person: it never claims to be him and never invents quotes from him.

[MIT](LICENSE)

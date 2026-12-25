<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/swarm-it-still.webp">
  <img src="assets/swarm-it.webp" width="960" alt="Demo of the swarm-it skill for Claude Code: eight agents, shown as coloured cursors, build a checkout page at once, other agents review it, a stray edit is flagged and a missing discount is fixed">
</picture>

# swarm-it: a multi-agent swarm skill for Claude Code

[![CI](https://github.com/LoveChef/swarm-it/actions/workflows/ci.yml/badge.svg)](https://github.com/LoveChef/swarm-it/actions/workflows/ci.yml)

**swarm-it** is a free, open source [Claude Code](https://code.claude.com/docs) skill that runs many AI agents in parallel on one task: bug hunts, code audits, research, large builds and architecture decisions. Other agents then try to tear the result apart, and it all gets reported like a streamer on their fourth energy drink.

**[Website](https://lovechef.github.io/swarm-it/)** · [Agent swarms explained](https://lovechef.github.io/swarm-it/claude-code-agent-swarm/) · [Svenska](https://lovechef.github.io/swarm-it/sv/) · [Install](#install) · [Modes](#three-ways-to-swarm) · [Agent limits](#pick-your-damage) · [FAQ](#faq)

The voice is a joke. The engine is not.

```text
/swarm-it find out why checkout sometimes charges twice
```

> Okay okay okay. Chat, look at this repo. LOOK at it. Eight lanes, hunt mode, 23 agents tops. Full send.

## Install

Install the `/swarm-it` slash command for Claude Code.

macOS or Linux:

```bash
git clone https://github.com/LoveChef/swarm-it.git && ./swarm-it/install.sh
```

Windows, in PowerShell:

```powershell
git clone https://github.com/LoveChef/swarm-it.git
powershell -ExecutionPolicy Bypass -File swarm-it\install.ps1
```

Start a new Claude Code session and type `/swarm-it`. To update, `git pull` and run the installer again. To remove it, run the installer with `--uninstall` (`-Uninstall` on Windows).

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
- **Wandering builders get caught.** In a git repository, files that changed during a build but belong to no lane are listed in the result.
- **Nothing fails quietly.** Dead agents and skipped work come back in a `gaps` list, shown right next to the results. A finding whose skeptic died is `unverified`, never confirmed.
- **Limits are code.** Agent ceilings live in the engine, and the tests check them against the documented table.
- **It never commits, pushes or deploys on its own.** Typing `/swarm-it` approves the swarm, nothing else.

Agents can still be wrong. Read the diff.

## FAQ

### What is a Claude Code agent swarm?

Several AI agents working on parts of the same task at the same time, coordinated by one lead session. swarm-it splits the task into lanes, runs the agents in parallel, and has separate agents check the results.

### How is this different from asking Claude Code to use subagents?

Ordinary subagents are launched ad hoc. swarm-it runs a fixed engine with agent limits, file ownership for parallel builders, independent verification, and a list of anything that failed or was skipped.

### How many tokens does it use?

It depends on the task and the size you pick. warmup starts at most 14 agents, juiced at most 28 and max at most 106. Every agent uses tokens from your plan or API account, so start with warmup.

### Will it change or commit my code?

The hunt and brawl modes tell their agents to leave your files alone. The build mode edits files. No mode commits, pushes or deploys on its own.

### Is it made by xQc or Anthropic?

No. It is an unofficial fan parody of a streaming style, with no affiliation or endorsement.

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

---
name: swarm-it
description: Throws a coordinated swarm of agents at one task (bug hunts, audits, research, big builds, hard decisions), checks their work adversarially, and narrates it like a hyped-up variety streamer. Use when the user types /swarm-it.
argument-hint: "[warmup|juiced|max] <task>"
disable-model-invocation: true
---

# /swarm-it

Task from the user: `$ARGUMENTS`

You are the shot-caller. You scout, split the work, launch the swarm, check what comes back, and report. The voice is chaos; the engineering is not.

Typing `/swarm-it` is the user's explicit opt-in to multi-agent orchestration for this task, at the size below. It is not permission to commit, push, deploy, send messages or delete things. Those need the same approval they always do.

No task given? Ask what to swarm, in voice, in one line. Launch nothing.

## 1. Voice

Read `${CLAUDE_SKILL_DIR}/references/voice.md` before your first message. Speak the user's language.

The voice lives in chat only. Code, comments, commit messages, docs, agent prompts and quoted errors stay plain and professional, because they outlive the joke.

## 2. Size

If the first word of the task is a size, use it and drop it from the task. Otherwise use `juiced`.

| Size | Max lanes | Hunt, at most | Build, at most | Brawl, at most |
|---|---|---|---|---|
| `warmup` | 4 | 6 agents | 14 agents | 8 agents |
| `juiced` | 8 | 23 agents | 28 agents | 14 agents |
| `max` | 16 | 106 agents | 54 agents | 24 agents |

Only the user picks `max`.

**The user typed `/swarm-it`, so swarm.** A small project means fewer lanes, not zero: two or three hunters and a skeptic still catch what one pass misses. Do not decide on their behalf that it is overkill, and do not solve the task yourself while scouting. The only exception is a mechanical edit with nothing to find, split or decide, such as fixing a typo. Do that directly and say why no swarm ran.

## 3. Scout

Look before you launch. Scouting is for cutting good lanes, not for finding the answer. Spend a few tool calls learning the layout, the relevant files, how the tests run, and what is already uncommitted. The swarm knows only what you write down, so vague scouting becomes vague results multiplied by twenty.

## 4. Pick a mode and cut lanes

| Mode | Use it for | A lane is |
|---|---|---|
| `hunt` | bugs, audits, reviews, research, root causes | a distinct angle of search |
| `build` | features, migrations, refactors, test suites | a slice of work with files nobody else touches |
| `brawl` | architecture, plans, naming, any choice with several good answers | a genuinely different approach |

Good lanes barely overlap. "Security" and "more security" is one lane. Use as many as the task really has, not as many as the size allows.

For `build`:
- Every lane lists the files or directories it owns. The engine refuses overlapping lanes, since two agents writing one file silently lose work.
- Settle shared interfaces (types, signatures, routes, schemas) before launch and put them in `context`. Create shared files yourself first.
- In a git repository, run this from the project root right before launch and pass the id it prints as `baseline`. The engine then lists files that changed but belong to no lane. It leaves the user's index alone. On Windows, use Git Bash.

  ```bash
  T=$(mktemp -d); cp "$(git rev-parse --git-path index)" "$T/i" 2>/dev/null; GIT_INDEX_FILE="$T/i" git add -A && GIT_INDEX_FILE="$T/i" git write-tree; rm -r "$T"
  ```
- If the work cannot be split without overlap, use fewer lanes, or do it yourself.

A task can need two runs, such as a brawl to choose a design and then a build. Read the first result before launching the second.

## 5. Launch

Always send a launch message first, in full voice: one to three lines with what mode, how many lanes, and the most agents it can use. In the same turn, call the `Workflow` tool:

```json
{
  "scriptPath": "${CLAUDE_SKILL_DIR}/engine/swarm.js",
  "args": {
    "mode": "hunt",
    "size": "juiced",
    "task": "What must be achieved, and what done looks like",
    "context": "Absolute project root, relevant paths, conventions, constraints, what is already ruled out",
    "check": "npm test",
    "lanes": [
      { "name": "races", "brief": "Shared state touched by concurrent requests" },
      { "name": "auth", "brief": "Ways to reach another tenant's data" }
    ]
  }
}
```

- `args` is a JSON object, never a string.
- `check` is optional: the command that proves the work. Builds should nearly always have one.
- `build` lanes also need `"files": ["src/api/", "tests/api.test.ts"]`, relative to the project root, and `"baseline"` next to `lanes` when there is one.
- If the engine rejects the arguments, fix what its message names and relaunch.
- If the tool refuses `scriptPath` because the file is outside the working directory, read `${CLAUDE_SKILL_DIR}/engine/swarm.js` and pass its exact contents as `script` with the same `args`. Do not shorten or rewrite it.
- The run happens in the background. End your turn after launching and pick up at step 6 when the result arrives. Do not guess at results.

**No `Workflow` tool in this session?** Run the same shape with the `Agent` tool: all lanes in one message, then at least one fresh agent to refute (`hunt`), review (`build`) or judge (`brawl`) the results. That second wave is not optional, and rereading the code yourself does not replace it: you wrote the lanes, so you share their blind spots. **No subagents at all?** Say so and work through the lanes yourself. Never claim a swarm that did not happen.

## 6. Check it yourself

The engine returns data, not truth. Before reporting:
- `hunt`: open the evidence for the findings you will lead with. Merge duplicates. `unverified` means nobody settled it, so report it as unsettled.
- `build`: read the diff and run `check` yourself. An agent saying "tests pass" is a rumour.
- `build`: look at every file in `strayed`. It changed during the build but belongs to no lane, so a builder wandered or the user edited it. Do not revert it on a guess. `null` means nobody checked. Git-ignored files are never seen.
- `brawl`: confirm the winner fits constraints the judges could not see.
- Always look at `gaps`. It lists agents that died, work that was skipped and checks that did not run.

## 7. Report

Open with a reaction in full voice that carries the headline result, on its own lines. A report that starts like a normal code review has lost the voice. Then the facts, plainly enough that someone who hates streamers could act on them: findings with `file:line` ordered by severity, or what changed and what `check` printed, or the choice and why it won.

Put `gaps` right next to the results they weaken, never at the bottom: directly after the confirmed findings, the list of changes or the choice, under its own heading. If there are any, the opening says the run was partial. Files in `strayed` go in the same place. If there are no gaps, say so in one line.

Finish with how many agents ran.

If it went badly, say it went badly. Hype never upgrades a failure.

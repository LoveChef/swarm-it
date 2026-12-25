import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const source = read('skills/swarm-it/engine/swarm.js').replace('export const meta', 'const meta')
const AsyncFunction = (async () => {}).constructor
const engine = new AsyncFunction('agent', 'parallel', 'pipeline', 'phase', 'log', 'args', source)

// Same contract as the Workflow runtime: a thunk or stage that throws becomes null.
const parallel = (thunks) => Promise.all(thunks.map(async (t) => { try { return await t() } catch { return null } }))
const pipeline = (items, ...stages) => Promise.all(items.map(async (item, i) => {
  let value = item
  try { for (const stage of stages) value = await stage(value, item, i) } catch { return null }
  return value
}))

async function run(args, reply) {
  const calls = []
  const agent = async (prompt, opts) => {
    calls.push({ prompt, ...opts })
    return reply(opts.label, prompt)
  }
  const result = await engine(agent, parallel, pipeline, () => {}, () => {}, args)
  assert.equal(result.agents, calls.length)
  return { result, labels: calls.map((c) => c.label), calls }
}

const lanes = (n, files) => Array.from({ length: n }, (_, i) => ({
  name: `l${i}`, brief: 'look', ...(files && { files: [`src/l${i}/`] }),
}))
const finding = (title, location = 'a.js:1') => ({ title, location, severity: 'high', detail: 'd', evidence: 'e' })
const idsIn = (prompt) => [...prompt.matchAll(/"id": (\d+)/g)].map((m) => Number(m[1]))
const verdicts = (prompt, verdict) => ({ verdicts: idsIn(prompt).map((id) => ({ id, verdict, reason: 'r' })) })
const blocker = { severity: 'blocker', location: 'x', problem: 'p', fix: 'f' }

// Worst case for every mode: always something new, always another blocker.
let n = 0
const greedy = (label, prompt) => {
  const kind = label.split(':')[0]
  if (kind === 'hunt') return { findings: Array.from({ length: 5 }, () => finding(`bug ${n++}`)) }
  if (kind === 'skeptic') return verdicts(prompt, 'confirmed')
  if (kind === 'critic') return { lanes: lanes(30) }
  if (kind === 'build' || kind === 'fix') return { status: 'done', summary: 's', files: [], remaining: [] }
  if (kind === 'review' || kind === 'final-review') return { issues: [blocker] }
  if (kind === 'integrate') return { passed: true, evidence: 'ok', changes: '', remaining: [] }
  if (kind === 'pitch') return { summary: 's', proposal: 'p', tradeoffs: 't', risks: 'r' }
  if (kind === 'judge') return { scores: idsIn(prompt).map((id) => ({ id, score: id, reason: 'r' })) }
  if (kind === 'final-call') return { decision: 'd', why: 'w', borrowed: '', risks: '', nextSteps: [] }
  throw new Error(`unexpected agent ${label}`)
}

test('agent ceilings match the table in SKILL.md', async () => {
  const skill = read('skills/swarm-it/SKILL.md')
  for (const size of ['warmup', 'juiced', 'max']) {
    const row = skill.split('\n').find((l) => l.startsWith(`| \`${size}\``))
    const [max, hunt, build, brawl] = row.match(/\d+/g).map(Number)
    for (const [mode, ceiling] of Object.entries({ hunt, build, brawl })) {
      const { result } = await run({ mode, size, task: 't', lanes: lanes(max, true) }, greedy)
      assert.equal(result.agents, ceiling, `${size} ${mode}`)
    }
  }
})

test('rejects bad arguments before spawning anything', async () => {
  const ok = { mode: 'hunt', task: 't', lanes: lanes(2) }
  const own = (...files) => ({ mode: 'build', task: 't', lanes: files.map((f, i) => ({ name: `l${i}`, brief: 'b', files: f })) })
  const bad = [
    [undefined, /JSON object/], ['nope', /JSON object/],
    [{ ...ok, mode: 'x' }, /mode/], [{ ...ok, size: 'constructor' }, /size/], [{ ...ok, task: ' ' }, /task/],
    [{ ...ok, lanes: [] }, /non-empty/], [{ ...ok, lanes: lanes(9) }, /allows 8/],
    [{ ...ok, lanes: [lanes(1)[0], lanes(1)[0]] }, /duplicate/],
    [{ ...ok, mode: 'brawl', lanes: lanes(1) }, /at least 2/],
    [{ ...ok, mode: 'build' }, /must list the files/],
    [own(['src/a.js'], ['src/a.js']), /overlap/], [own(['src'], ['./src/b.js']), /overlap/],
    [own(['src/A.js'], ['src/a.js']), /overlap/], [own(['.'], ['x.js']), /overlap/],
    [{ ...own(['a']), baseline: 'HEAD; rm -rf x' }, /tree id/],
    [own(['src/*.js']), /glob/], [own(['../x']), /relative/], [own(['/etc/x']), /relative/],
  ]
  for (const [args, message] of bad) {
    await assert.rejects(run(args, () => assert.fail('spawned an agent')), message)
  }
})

test('accepts sibling prefixes, route segments and stringified args', async () => {
  const args = { mode: 'build', size: 'warmup', task: 't', lanes: [
    { name: 'a', brief: 'b', files: ['src/api'] },
    { name: 'b', brief: 'b', files: ['src/api-v2', 'app/[id]/page.tsx'] },
  ] }
  const { result } = await run(JSON.stringify(args), greedy)
  assert.equal(result.lanes.length, 2)
})

test('hunt deduplicates and sorts verdicts into buckets', async () => {
  const { result } = await run({ mode: 'hunt', size: 'warmup', task: 't', lanes: lanes(2) }, (label, prompt) => {
    if (label.startsWith('hunt')) return { findings: [finding('Same Bug'), finding('same  bug'), finding(label), finding(`x ${label}`)] }
    const [first, second] = idsIn(prompt)
    return { verdicts: [{ id: first, verdict: 'confirmed', reason: '' }, { id: second, verdict: 'refuted', reason: '' }, { id: 999, verdict: 'confirmed', reason: '' }] }
  })
  assert.deepEqual([result.confirmed, result.refuted, result.unverified].map((x) => x.length), [2, 2, 1])
})

test('a dead skeptic leaves findings unverified, not confirmed or dropped', async () => {
  const { result } = await run({ mode: 'hunt', size: 'warmup', task: 't', lanes: lanes(1) }, (label) => {
    if (label.startsWith('hunt')) return { findings: [finding('bug')] }
    throw new Error('boom')
  })
  assert.equal(result.unverified.length, 1)
  assert.match(result.gaps[0], /skeptic.*boom/)
})

test('max needs a majority, and repeated ids are not extra votes', async () => {
  const go = (perSkeptic) => run({ mode: 'hunt', size: 'max', task: 't', lanes: lanes(1) }, (label, prompt) => {
    if (label.startsWith('hunt')) return { findings: [finding('bug')] }
    if (label.startsWith('critic')) return { lanes: [] }
    const vote = perSkeptic[Number(label.split('.')[1]) - 1]
    const once = verdicts(prompt, vote).verdicts
    return { verdicts: [...once, ...once] }
  })
  assert.equal((await go(['confirmed', 'confirmed', 'refuted'])).result.confirmed.length, 1)
  assert.equal((await go(['confirmed', 'refuted', 'uncertain'])).result.unverified.length, 1)
})

test('lanes the critic wanted but did not get are listed as gaps', async () => {
  const { result } = await run({ mode: 'hunt', task: 't', lanes: lanes(1) }, greedy)
  assert.equal(result.gaps.filter((g) => g.startsWith('not searched')).length, 26)
})

test('build stops early when clean, and is not ready without a real review', async () => {
  const args = { mode: 'build', task: 't', check: 'make test', lanes: lanes(2, true) }
  const clean = (label, prompt) => (label.includes('review') ? { issues: [] } : greedy(label, prompt))
  const good = await run(args, clean)
  assert.equal(good.result.ready, true)
  assert.equal(good.result.agents, 6)
  assert.match(good.calls.find((c) => c.label === 'integrate:1').prompt, /make test/)

  const unreviewed = await run(args, (l, p) => (l.startsWith('final-review') ? null : clean(l, p)))
  assert.equal(unreviewed.result.ready, false)
  const failing = await run(args, (l, p) => (l.startsWith('integrate') ? { passed: false, evidence: 'red', changes: '', remaining: [] } : clean(l, p)))
  assert.equal(failing.result.ready, false)
})

test('a dead builder skips its review but reaches the integrator', async () => {
  const { result, labels } = await run({ mode: 'build', size: 'warmup', task: 't', lanes: lanes(2, true) },
    (l, p) => (l === 'build:l0' ? null : greedy(l, p)))
  assert.ok(!labels.includes('review:l0'))
  assert.equal(result.lanes[0].built, null)
  assert.match(result.gaps[0], /build:l0/)
})

test('brawl hides names from judges, ranks by score and survives dead contenders', async () => {
  const { result, calls } = await run({ mode: 'brawl', task: 't', lanes: lanes(3) },
    (l, p) => (l === 'pitch:l0' ? null : greedy(l, p)))
  assert.deepEqual(result.ranking.map((r) => r.name), ['l2', 'l1'])
  for (const call of calls.filter((c) => c.label.startsWith('judge'))) assert.doesNotMatch(call.prompt, /"name"/)

  const dead = await run({ mode: 'brawl', task: 't', lanes: lanes(2) }, () => null)
  assert.equal(dead.result.decision, null)
  assert.equal(dead.result.agents, 2)
})

// `bash` on a Windows PATH can be WSL, so name Git Bash.
const bash = process.platform === 'win32' ? 'C:\\Program Files\\Git\\bin\\bash.exe' : 'bash'
const strayCommand = (prompt) => prompt.split('\n').find((l) => l.startsWith('NOW='))

test('the stray check finds exactly the changed files no lane owns', async () => {
  const root = mkdtempSync(join(tmpdir(), 'swarm it '))
  const project = join(root, 'packages/app')
  const write = (file, text) => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), text)
  }
  const sh = (command) => execFileSync(bash, ['-c', command], { cwd: project, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  try {
    for (const file of ['packages/app/src/a.js', 'packages/app/gone.js', 'packages/app/dirty.js', 'packages/app/busy.js', 'packages/app/still.js', 'other.js']) write(file, '1')
    sh('cd ../.. && git init -q && git add -A && git -c user.name=t -c user.email=t@t commit -qm x')
    write('packages/app/dirty.js', 'user edit before the run')
    write('packages/app/busy.js', 'user edit before the run')
    const before = sh('git status --porcelain')
    const skill = read('skills/swarm-it/SKILL.md')
    const snapshot = skill.split('\n').find((l) => l.trim().startsWith('T=$(mktemp')).trim()
    const baseline = sh(snapshot)
    assert.match(baseline, /^[0-9a-f]{40}$/)
    assert.equal(sh('git status --porcelain'), before, 'the real index was touched')

    const args = { mode: 'build', size: 'warmup', task: 't', baseline, lanes: [
      { name: 'a', brief: 'b', files: ['./SRC/', "it's.js"] },
      { name: 'b', brief: 'b', files: ['app/[id]/page.tsx'] },
    ] }
    let printed
    const { result, calls } = await run(args, (label, prompt) => {
      if (label === 'build:a') {
        write('packages/app/src/a.js', '2')
        write('packages/app/src/deep/new.js', '2')
        write("packages/app/it's.js", '2')
        write('packages/app/app/[id]/page.tsx', '2')
        write('packages/app/app/i/page.tsx', 'stray')
        write('packages/app/busy.js', 'stray')
        write('packages/app/å.js', 'stray')
        write('other.js', 'stray')
        rmSync(join(project, 'gone.js'))
      }
      if (label === 'integrate:1') {
        const command = strayCommand(prompt)
        assert.ok(command.includes(snapshot), 'SKILL.md and the engine use different snapshots')
        printed = sh(command).split('\n')
        return { ...greedy(label, prompt), strayed: { checked: true, files: printed } }
      }
      return label.includes('review') ? { issues: [] } : greedy(label, prompt)
    })
    assert.deepEqual(result.strayed.toSorted(), ['other.js', 'packages/app/app/i/page.tsx', 'packages/app/busy.js', 'packages/app/gone.js', 'packages/app/å.js'].toSorted())
    assert.deepEqual(result.gaps, [])
    assert.match(calls.find((c) => c.label === 'final-review:1').prompt, /before integration\n[^#]*other\.js/)

    const whole = await run({ ...args, lanes: [{ name: 'a', brief: 'b', files: ['.'] }] }, greedy)
    assert.equal(sh(strayCommand(whole.calls.find((c) => c.label === 'integrate:1').prompt)), 'other.js')
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 })
  }
})

test('a stray check that did not run is a gap, never a clean result', async () => {
  const args = { mode: 'build', size: 'juiced', task: 't', lanes: lanes(2, true) }
  const none = await run(args, greedy)
  assert.equal(none.result.strayed, null)
  assert.match(none.result.gaps[0], /no baseline/)

  const withBase = { ...args, baseline: 'a'.repeat(40) }
  const failed = await run(withBase, (l, p) => ({ ...greedy(l, p), ...(l === 'integrate:1' && { strayed: { checked: false, files: [] } }) }))
  assert.equal(failed.result.strayed, null)
  assert.match(failed.result.gaps[0], /did not finish/)
  assert.equal(strayCommand(failed.calls.find((c) => c.label === 'integrate:2').prompt), undefined)

  const dead = await run(withBase, (l, p) => (l === 'integrate:1' ? null : greedy(l, p)))
  assert.equal(dead.result.strayed, null)
  assert.equal(dead.result.gaps.length, 2)
})

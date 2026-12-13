---
title: One Mailbox per Session Ends the Race Conditions
date: 2026-12-13
tag: Architecture
description: Deleting a session during a boot left orphan containers behind, and clicking Stop while DDEV was starting simply failed. How one mailbox per session puts every environment change in order.
---

::note
This post is a look under the hood. It explains how the Knecht server manages the dev environment of a [session](/updates/sessions-rebuilt), not what you do with it. What Knecht does is on the [home page](/), and the two tiers are explained in [A light container until the preview is needed](/updates/lightweight-workspaces).
::

Every session in Knecht runs in its own container environment. It starts as a small code workspace or boots into a full [DDEV](https://ddev.com) preview with a database and dev server. Over time, Knecht boots, stops, reboots, archives and deletes that environment.

When two of those actions ran at the same time, things broke. Since [version 0.23.1](https://github.com/knecht-works/knecht-cloud/releases/tag/v0.23.1), every session runs all changes to its environment one after another through a single mailbox. This post shows what broke, how the mailbox works, and how we handle cancellations and restarts.

## The Problem

Each transition on its own was simple. The mess was that six places changed Docker and [SQLite](https://www.sqlite.org/) for the same session. A run's boot step, dashboard buttons (stop, reboot, restore, start preview), the idle reaper, the archive reaper, the startup reconciler, and deleting a session all wrote to the same state.

The old guard looked like this:

```ts [server/daemon/envs.ts]
const transitions = new Map<number, EnvTransition>()

export async function inTransition(sessionId: number, kind: EnvTransition, fn: () => Promise<void>) {
  const running = transitions.get(sessionId)
  if (running) throw new Error(`The environment is ${running}`)
  transitions.set(sessionId, kind)
  try {
    await Promise.allSettled(starts.get(sessionId) ?? [])
    await fn()
  }
  finally {
    transitions.delete(sessionId)
  }
}
```

If anything was already running, the next action simply blew up with "The environment is booting". On top of that, every single workflow step can start the lightweight workspace container. Showing a loading state for that would make the UI flicker, so we tracked those starts in a separate place that other transitions had to wait for. We ended up with two separate guards with different rules, and every caller had to remember both. As you can imagine it was a mess.

### What Actually Broke

The worst bugs showed up whenever two actions collided on the same session.

- Someone deleted a session while DDEV was still booting. The session disappeared from the dashboard, yet the boot kept running and left orphan Docker containers behind.
- A boot failed and left the session marked as `stopped`. Retrying the boot started the containers again, then crashed because the code that switches a session to `preview` refused to run on a `stopped` session. The containers kept running, while the dashboard still showed the session as stopped.
- Someone opened a terminal or started a step right while a preview boot was cleaning up the old workspace container. The boot deleted the container the other request had just started.

It felt like every time we fixed one of these collisions, the next one popped up somewhere else. We needed to fix this.

## One Mailbox per Session

We skipped the usual alternatives. A flat state enum (`codeStopped`, `previewBooting` and so on) explodes as soon as you combine states, tiers and running actions. A job queue like [BullMQ](https://docs.bullmq.io) or [pg-boss](https://github.com/timgit/pg-boss) would pull in extra infrastructure like Redis or Postgres, and two jobs for the same session would still need their own lock. A statechart library like [XState](https://stately.ai/docs/xstate) models states well, when our real problem was ordering.

Instead, we borrowed an idea from the [actor model](https://en.wikipedia.org/wiki/Actor_model) and [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/what-are-durable-objects/). Every session gets its own **mailbox**.

Think of a mailbox as an inbox for one session. Nobody touches a session's containers directly anymore. Instead, the boot step, dashboard buttons and background reapers all drop their request into that session's mailbox. The mailbox runs one request at a time, in the order it arrived. Different sessions have different mailboxes, so they still run in parallel.

```text
Boot step        ──┐
Dashboard (stop) ──┼──> Mailbox (Session 42) ──> one action at a time
Idle reaper      ──┘
```

### Under the Hood

At its core, it is just a `Map` that holds the last promise for each ID. Every new function chains onto that promise with `.then(fn)`.

```ts
const mailboxes = new Map<number, Promise<void>>()

function enqueue(id: number, fn: () => Promise<void>) {
  const previous = mailboxes.get(id) ?? Promise.resolve()
  const next = previous.then(fn)
  mailboxes.set(id, next.catch(() => {}))
  return next
}
```

Here is what happens step by step. If nothing is running for an ID, `previous` is an already resolved promise and `fn` starts right away. If another task is still running, `previous.then(fn)` waits until that task finishes before starting `fn`. Storing `next.catch(() => {})` moves the end of the queue forward and makes sure a failed task never blocks the next one, while `return next` still sends the error back to its caller. Different IDs (Sessions) get their own entries in the map and run in parallel.

In Knecht, `inMailbox` builds directly on those lines from above and adds two things:

```ts [server/daemon/session-env.ts]
export function inMailbox(sessionId: number, fn: () => Promise<void>) {
  if (!getSessionRow(sessionId)) throw new SessionGone(sessionId)

  const box = getOrCreateMailbox(sessionId)
  const next = box.tail.then(() => {
    if (!getSessionRow(sessionId)) throw new SessionGone(sessionId)
    box.running = new AbortController()
    return fn()
  })

  box.tail = next.catch(() => {})
  return next
}
```

- `getSessionRow` runs when an action enters the queue and again when its turn starts, so anything queued before a delete stops with `SessionGone`.
- `box.running` holds an `AbortController` for the active action, so Cancel and Delete can abort it right away.

Every place that touches a session's containers wraps its work in `inMailbox`:

```ts [server/daemon/envs.ts]
export function stopEnv(sessionId: number) {
  return inMailbox(sessionId, async () => {
    await stopEnvStack(sessionId)
    updateSession(sessionId, { envState: 'stopped' })
  })
}
```

::note
Cloudflare describes the gates behind Durable Objects in [Durable Objects: Easy, Fast, Correct, Choose Three](https://blog.cloudflare.com/durable-objects-easy-fast-correct-choose-three/). Unlike a Durable Object, which lets other requests in while waiting on an external `fetch()`, our mailbox stays closed across `ddev start`, `docker rm` and `tar`. Those commands are what change the containers, so letting another action slip in while they run would bring back the exact race conditions we wanted to eliminate.
::

### Deleting a Session Cleanly

Deleting a session while DDEV is booting used to leave orphan containers behind. If you tear down containers while a boot is still running, the boot keeps going and brings new containers right back up.

Now deleting a session happens in two parts. First, the API cancels active runs and deletes the session from SQLite right away, so it disappears from the dashboard immediately. Then it calls `deleteEnv` in the background:

```ts [server/daemon/envs.ts]
export async function deleteEnv(sessionId: number) {
  abortOperation(sessionId)
  await mailboxDrained(sessionId)
  await teardownSession(sessionId)
  rmSync(sessionArchiveDir(sessionId), { recursive: true, force: true })
}
```

Notice that `deleteEnv` does not go through `inMailbox` itself. If it queued up like a normal operation, it would wait behind a two-minute boot instead of stopping it. Instead, deleting the row from SQLite shuts the mailbox door right away, so `inMailbox` rejects every new or waiting request for that ID automatically. Next, `abortOperation` cancels whatever is running right now, and `mailboxDrained` waits until that last action has finished. Once the mailbox is empty, nothing else can run for this session, so `teardownSession` and `rmSync` can remove the containers, checkout and archives safely.

### Cancelling a Running Operation

Cancelling works much like deleting. If you click Cancel during a two-minute boot, it must not queue up behind the boot and wait. Instead, `cancelOperation` skips the queue and aborts the running action directly:

```ts [server/daemon/session-env.ts]
export function cancelOperation(sessionId: number) {
  const box = mailboxes.get(sessionId)
  if (!box?.running || !cancellable(box.operation)) return false
  box.running.abort(new OperationCancelled(sessionId))
  return true
}
```

Only `booting`, `rebooting` and `restoring` are cancellable. Stopping an archive halfway through would risk leaving broken files behind, so the dashboard hides all other environment buttons while an operation runs and shows Cancel only where cancelling makes sense.

Once the abort signal fires, the running operation cleans up after itself with one rule in mind. A cancel should always put the session back into its original state.

For example, if you boot a preview from a running `code` session, Knecht keeps the `code` workspace running while DDEV starts. It only removes the workspace once the preview is ready. If you cancel halfway through, Knecht stops the half-built DDEV stack and your `code` session keeps running untouched.

## State Changes and Server Restarts

A mailbox stops two actions from colliding, but two gaps remained. First, the rules for moving a session between states were still scattered across the codebase. Second, the mailbox lives in memory, so a server restart wipes it out mid-operation.

### One Map for All State Changes

Instead of checking `envState` in one place and `tier` in another, every allowed transition now lives in one TypeScript map. Simplified, it looks like this:

```ts [server/daemon/envs.ts]
const EVENTS = {
  boot: { from: ['up', 'stopped', 'archived'], to: { envState: 'up', tier: 'preview' } },
  stop: { from: ['up'], to: { envState: 'stopped' } },
  archive: { from: ['stopped'], to: { envState: 'archived' } },
  restore: { from: ['archived'], to: { envState: 'up' } },
  // checkOut, failBoot, start, expire
}
```

Each transition runs as a single SQL update with `WHERE id = ? AND env_state IN (...)`, so SQLite refuses any move from an unexpected state. Because `boot` updates both `envState` and `tier` in one step and explicitly allows starting from `stopped`, the retry bug from earlier is gone by design.

### Surviving a Restart

When the server restarts, those in-memory queues are gone. To recover cleanly, Knecht also writes the running operation (`booting`, `archiving` and so on) to an `env_operation` column in SQLite. On startup, Knecht checks those rows before any new requests enter the mailboxes. An interrupted archive or expiry runs again, and a half-built boot or reboot resets to `stopped`.

Queued tasks that had not started yet are simply dropped. They belonged to an HTTP request, a run or a background reaper that the restart interrupted anyway, and they have not touched Docker yet. Only the one operation that was already changing containers needs recovery.

## Conclusion

For a while, fixing environment bugs in Knecht felt like [whack-a-mole](https://en.wikipedia.org/wiki/Whac-A-Mole). Every time we patched one edge case, another strange combination of booting, stopping, deleting and background cleanup broke somewhere else.

In the end, the fix turned out to be surprisingly small. We did not need Redis, a job queue or a state machine library. A few lines of promise chaining per session, one map for the allowed state changes, and one column in SQLite to survive restarts were enough.

Working on sessions feels much calmer now. Clicking Cancel puts things back where they were, deleting a session no longer leaves orphan containers behind, and we do not have to keep two different locking rules in our heads every time we touch this code.

# pi-timestamp

A [pi](https://github.com/earendil-works/pi) package (single extension) that
records, for each exchange, when the message was sent, when the LLM finished
responding, and how long the LLM turn took — as an inline block in the
conversation.

## What it does

- Records the incoming message time and measures the full exchange from the
  first `agent_start` to `agent_settled`, including retries, recovery, and
  automatic continuations. Queued/steering input does not reset the clock.
- While running in the TUI, adds total elapsed time and time since the last
  activity to Pi's **Working indicator**, keeping the normal animated spinner:
  `Working… · 12m 30s total · last activity 2m 15s ago`.
  It refreshes once per second and restores the default label when the exchange
  settles. No extra widget or footer line is added.
  Retry/compaction indicators keep their own labels; the clocks continue
  counting and reappear when Pi returns to Working.
- Injects one inline **custom message** into the session after the whole
  exchange settles (including stopped/failed exchanges), e.g.:

  ```
  ⏱ 2026-07-07 07:03:25 EDT → LLM 2026-07-07 07:03:30 EDT · turn took 4.8s
  ```

- Because it's a real session entry, the timing:
  - shows in the TUI transcript (with a custom renderer; expand it to see the
    UTC ISO timestamps and exact millisecond duration), and
  - is included in `/export` (HTML) and `/share` output.
- The timing blocks are stripped from the LLM context (via the `context` event),
  so they never pollute the conversation the model sees.

Duration formatting rolls up by magnitude: `850ms`, `5.1s`, `1m 30s`, or
`2h 2m 5s`.

## Last activity

The activity clock starts with the exchange and resets on assistant message
start/update/end (including streamed text, thinking, and tool arguments), or
any tool starting, reporting partial output, or finishing. Parallel tools share
one clock: the most recent event from any tool wins. The total clock never resets
during an exchange. Spinner/timer redraws, input, and custom messages do not
count as activity.

This measures agent/tool events, not literal screen changes: collapsed thinking
still counts, and a tool running silently can be healthy even when the activity
clock is high. Activity is displayed on the next one-second refresh and isn't
added to the final persisted timestamp.

## Timezones

Times are **always stored as UTC** (epoch milliseconds, timezone-agnostic). Only
the *display* is localized.

Configure the display timezone with the `PI_TIMESTAMP_TZ` environment variable:

| Value | Effect |
|-------|--------|
| unset or `local` | system timezone (default) |
| `UTC` | UTC |
| any IANA name, e.g. `America/Los_Angeles`, `Asia/Tokyo` | that zone |

An unrecognized value falls back to the system timezone.

```bash
PI_TIMESTAMP_TZ=UTC pi
```

## Lifecycle and compatibility

Uses Pi's `agent_settled` event, not `agent_end`: the latter can fire multiple
times during one exchange as Pi retries errors. The final block is sent with
`{ triggerTurn: false }`, so it cannot start another LLM turn. Requires Pi with
`agent_settled` support; development dependencies and type checks target Pi 1.11.0.

Print (`-p`), JSON, and RPC modes still record the final timestamp, without
customizing the Working indicator. Refresh timers and timing state are cleared
on session changes, reload, and shutdown. The live timer itself is not persisted.

The live timer uses `ctx.ui.setWorkingMessage()`, a shared label rather than an
append-only slot. Other extensions customizing this label can conflict.

## Layout

```
package.json                    # pi package manifest (pi.extensions -> ./extensions)
extensions/timestamp-logger.ts   # the extension
tests/timestamp-logger.test.mjs   # lifecycle and live-timer regression tests
```

## Development

The development host pins a vulnerable minimatch. The temporary npm override
selects 11.0.13 (glob compilation, escaping, cache and brace-alternative fixes); remove it once the
host selects a fixed version. This does not change an installed Pi host.

With Node.js 22.19+ (native TypeScript support):

```bash
npm install
npm test
npm run typecheck
```

## Install / use

Install as a pi package (global or project-local):

```bash
pi install /Users/ewelch/projects/pi-extensions/pi-timestamp        # global
pi install -l /Users/ewelch/projects/pi-extensions/pi-timestamp     # project-local
```

Or reference the folder directly for a single run:

```bash
pi -e /Users/ewelch/projects/pi-extensions/pi-timestamp
```

> Note: because this is a package, do not also drop the file in a project's
> `.pi/extensions/` — that would load it twice and produce duplicate blocks.

The development lock also overrides `cross-spawn` to 7.1.2 to fix [Windows batch argument injection](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). Version 8 removes the default callable/`.sync` API required by the pinned host, so this selects the newest compatible 7.x fix; remove the override when the host pins a fixed version. It does not update an installed Pi host. Windows runtime behavior is not validated by Linux tests.

Minimatch 11.0.13 retains the [shared-cache isolation](https://github.com/advisories/GHSA-3924-r96c-gp9w) fix and corrects normalized inherited-option cache keys. The development lock also overrides `semver` to 7.8.6 for [range-parser denial of service](https://github.com/advisories/GHSA-rfgr-cjwv-66j6); remove the override once the host selects a fixed version. Tests cover cache isolation, avoidance of the backtracking comparator expression, Unicode comparator boundaries and long prefixes. The brace-alternative regression also checks that unmatched brackets in separate alternatives cannot form a synthetic character class.

These overrides and tests cover the separately resolved development dependencies, not private copies embedded in Pi's bundled CLI. A clean npm audit does not establish those embedded copies are fixed. This does not update an independently installed Pi host.


The development graph still has the moderate [minimatch compile-time CPU denial of service](https://github.com/advisories/GHSA-p9q2-3w37-w9wr).
The 11.0.25 fix becomes eligible under the 120-hour dependency cooldown at
2026-12-30 21:29:13.651 UTC; this update retains 11.0.13 rather than bypassing
that policy. Pi's prebundled CLI has a separate matcher copy that an npm override
does not rewrite. Do not treat these development updates as an installed-host fix.

Independent review of Pi 1.11.0's bundled `chunk-MQWENWES.js` also found
7.8.5-style semver `COMPARATORTRIM` execution. The separately resolved 7.8.6
override and its regression tests do **not** fix or validate this embedded copy.
The verified immutable Pi tarball provides a conservative publication-age bound
for all its exact bundled bytes, not proof that embedded dependencies are secure.

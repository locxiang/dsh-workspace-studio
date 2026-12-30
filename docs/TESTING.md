# Verification and testing

## Automated checks

```sh
npm ci
npm run check
```

`npm run check` runs, in order:

1. `build:check` — rebuilds the browser bundle in memory and verifies that the
   committed `dist/client.js` matches `src/client/`.
2. `lint` — ESLint checks for unresolved identifiers, unreachable code,
   duplicate keys, and unused variables.
3. `node scripts/check.mjs` — validates release metadata, claimed package files,
   bundle resources, Chinese/English dictionary parity and placeholders,
   translation key references, and the Host entry exports.
4. `node --test test/*.test.mjs` — runs the self-contained test suite.

The suite uses only Node built-ins and temporary files. It does not require a
running DSH process, network access, a model account, or real project data.

## Covered by automated tests

| Area | Main assertions |
|---|---|
| Project evidence (`test/ai.test.mjs`) | Read-only collection, bounded sizes, hidden/dependency/binary/symlink exclusion, package privacy canaries, no absolute root in prompt, missing/empty projects |
| Prompt and output (`test/ai.test.mjs`) | Evidence is marked untrusted; bilingual instruction; fenced/surrounded JSON accepted; unknown fields ignored; invalid/oversized fields rejected |
| Storage (`test/domain.test.mjs`) | Profile and settings normalization, invalid values rejected, schema version and compatibility declaration, 32 KiB request limit |
| Profile HTTP routes (`test/profiles.test.mjs`) | Auth route registration, state reads, method guards, save/clear behavior, validation/existence errors, storage failure, raw body bound, no rename side effect in the metadata route |
| Activity ordering (`test/order.test.mjs`, `test/sorter.test.mjs`) | Newest per-workspace session wins; deterministic creation fallback; stable ties; native `insertBefore` moves; coalesced events; no-op when ordered; manual pause/resume; settings errors; timeout/failure recovery; disposal aborts in-flight scan |
| AI route (`test/suggest.test.mjs`) | Default model selection, 600-token limit, lowest reasoning effort, source list, no persistence call, validation/missing workspace, unreadable project, unavailable model; success and failure classification; prepare/stream timeout; rate limit; single-flight exhaustion and recovery; client disconnect and unload abort without late response |

Tests use fake editable services and small synthetic project trees. In
particular, `test/suggest.test.mjs` injects a short timeout to test timeout
responses; the production default remains 90 seconds. AI tests use a fake
streaming model and never make a live provider request.

## Manual DSH verification

The live application check was performed on macOS with DSH Desktop
`0.4.0-rc.1`, dark theme, Simplified Chinese UI, and an expanded wide sidebar.
It covered:

- workspace profile save/clear, displayed name, color, folder icon tint, search,
  statistics, refresh, validation, and error/retry behavior;
- sidebar mode cycling and expansion behavior, running-workspace detection,
  manual row overrides, and persistence across plugin reload;
- a real default-model suggestion for two local workspaces, independent card
  drafts, adopt-into-editor without saving, cancel, and discard;
- folder path opening with confirming app feedback and foreground Finder;
- recent-activity sorting in native sidebar and registry order, manual mode
  allowing a native drag, returning to recent-activity sort, persistence, and
  preservation of profiles.

The public 1.0.0 refactor has additional automated coverage described above.
After refactoring, the installed bundle is reloaded and smoke-tested again in the
current DSH instance; see the release notes or pull request for the exact result.

## Known unverified or unsupported paths

- Light theme, narrow/collapsed sidebar, screen reader, and full keyboard-only
  traversal were not exhaustively exercised on the live application.
- Live-interface coverage of every AI error path (real rate limit, real 90-second
  timeout, regenerate button, cancel while streaming) is not complete; equivalent
  route branches are covered with fakes.
- Real Finder window contents were not inspected through automation (macOS
  automation permission was unavailable); feedback came from DSH and the
  foreground application.
- macOS was the only interactively tested platform.
- DSH versions below `0.4.0-rc.1`, at or above `0.5.0`, and future internal API
  changes are outside the declared compatibility range.

## Reporting a regression

Include the automated check output, DSH version, OS/theme/language, and minimal
reproduction details. Remove personal paths and never attach real credentials,
session bodies, or private project excerpts to a public issue.

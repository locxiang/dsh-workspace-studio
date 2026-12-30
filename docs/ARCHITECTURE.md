# Architecture

Workspace Studio is one DSH bundle with two runtimes:

- a **Host** plugin loaded by DSH from `index.js` as an ESM plugin;
- a **Client** panel and sidebar bridge loaded from the single generated file
  `dist/client.js` by DSH's browser module loader.

The project deliberately stays small and dependency-light. It uses DSH services
and native UI behavior instead of forking DSH or maintaining a parallel workspace
registry.

## Repository map

```text
index.js                         public Host entry point
cordis.patch.yml                 bundle patch loaded by DSH
package.json                     bundle metadata, exports, scripts, engine ranges
icon.svg, locale/*.json          DSH manifest presentation and plugin details
dist/client.js                   GENERATED browser bundle; do not edit
src/shared/protocol.js           constants shared by Host and Client
src/host/
  plugin.js                      composition root and optional service injection
  domain.js                      storage schema, migration declaration, validation
  http.js                        bounded JSON parsing and JSON/error responses
  routes/profiles.js             state, metadata, and ordering-preference APIs
  routes/suggest.js              AI route lifecycle, cancellation, timeout
  ai/evidence.js                 bounded read-only project evidence
  ai/prompt.js                   trust boundary and prompt construction
  ai/suggestion.js               response validation/normalization
  ai/index.js                    AI module public surface
  activity/order.js              pure newest-first ordering
  activity/sorter.js             event-driven, debounced native reorder coordinator
src/client/
  index.js                       DSH slot registration and panel wiring
  panel.js                       Workspace Studio React panel
  react.js                       small React element/state binding
  constants.js, locale.js        protocol constants, palette, bilingual strings
  errors.js, events.js, icons.js, styles.js, utils.js
  sidebar/mode-store.js          persisted expansion mode
  sidebar/mode-button.js         native sidebar header action
  sidebar/bridge.js              overlay capability and native row adapter
scripts/build.mjs                deterministic esbuild wrapper
scripts/check.mjs                manifest, locale, and key-reference checks
test/                            node:test suites and local fakes only
docs/                            architecture and verification notes
```

## Host lifecycle and dependency direction

`index.js` only re-exports `apply`, `inject`, and `name` from
`src/host/plugin.js`. DSH owns the plugin lifecycle.

1. `apply(ctx)` opens the plugin's own `storageDomain` with the declared schema
   and registers cleanup of that domain.
2. When `webServer` and `workspaceRegistry` are available, it registers profile
   routes and the activity sorter on that optional scoped context.
3. When `llm` and `agentDefaultModel` are also available, it creates and
   registers the suggestion endpoint. Without model services, editing,
   statistics, ordering, and navigation remain available and the AI endpoint is
   absent/unavailable.

The composition root depends on route/activity factories. Those depend on
domain or pure modules. Pure ordering, evidence, prompt, and output-validation
modules do not import the plugin entry, browser code, or each other's mutable
state. `src/shared/protocol.js` contains serializable constants only.

### Storage schema

The storage domain is `workspace_studio`.

- `version: 2`, `compatibleVersions: [1]`.
- `tables.profiles[workspaceId]` stores `{ description, color, updatedAt }`.
- `global` stores `{ orderBy: "recent" | "manual" }` (initial value `recent`).

Schema parsing explicitly picks known fields; it is not a pass-through of
arbitrary browser JSON. Display names are **not** stored here: they remain DSH
Workspace titles and use native rename behavior. Old version-1 state with no
global settings remains valid; profiles are not reset.

## HTTP surface

Every route below is registered as an exact authenticated Host route.
Responses set `Cache-Control: no-store` and use structured JSON errors with
stable machine-readable codes. Request bodies are bounded to 32 KiB.

| Method and path | Responsibility |
|---|---|
| `GET /workspace-studio/api/state` | Return profiles and `{ settings: { orderBy } }` |
| `POST /workspace-studio/api/metadata` | Validate then save/clear one profile |
| `POST /workspace-studio/api/settings` | Save `recent` or `manual`; trigger ordering when recent |
| `POST /workspace-studio/api/suggest` | Return a transient AI suggestion for review |

Workspace existence is verified before a write or analysis. Route handlers do
not expose filesystem errors, model responses, credentials, or session bodies.
The browser uses DSH's existing `/open-in-app/apps` and `/open-in-app/open`
endpoints for opening folders; this plugin's Host does not proxy arbitrary
paths to arbitrary applications.

## Recent-activity ordering

`src/host/activity/order.js` is a pure function over a Workspace projection and
a map of Session id to activity time. A Workspace's score is the maximum
activity time among its sessions; if none is known, its creation time is used.
Equal scores preserve the incoming registry order. The activity time comes
from DSH's Session summary `updatedAt`, the later of session creation and last
user-authored prompt.

`src/host/activity/sorter.js` listens to session activity/added/removed events
and workspace/environment domain changes. It coalesces bursts, runs at most
one scan, and aborts a scan on unload or after 15 seconds. It reads session
summaries only; message bodies are not read. When the desired order differs
from the registry order, it applies changes through
`workspaceRegistry.insertBefore`, the same durable ordering mechanism used by
DSH. It does not manipulate native DOM row positions.

The sorter checks the preference before every move, so switching to `manual`
or unloading can stop a partially applied scan. Already ordered lists produce
no writes. A maximum of two passes picks up changes that land mid-move. Errors
are logged as warnings and skipped; future events retry naturally.

Interface operations (description/color edits, expansion changes, AI drafting)
do not count as recent work. This policy is represented by absence from the
activity input, not by inspecting UI state.

## AI suggestion path

The AI endpoint is opt-in and has no automatic trigger, persistence, or tool
exposure to conversations.

1. Validate method, small JSON body, workspace id, and workspace existence.
2. Enforce one active analysis across the Host plugin instance.
3. Create an AbortController, a 90-second timer, and a response-close listener.
4. Resolve the workspace's default environment main directory from the native
   environment registry, then collect bounded evidence read-only.
5. Ask the configured default model for a name and description in the UI
   language, using the lowest available reasoning effort and at most 600
   output tokens.
6. Normalize untrusted output. Return `{ ok, suggestion: { title, description,
   sources } }` only on a valid finished response.

Evidence limits are enforced in code: at most 80 visible top-level entries,
32 direct child names from a small set of common source directories, five
README/manifest excerpts, and 12,000 total excerpt characters. README,
`package.json`, and other manifests have separate caps. Hidden items, symlinks,
common dependency/build/cache/secret directories, binaries, oversized files,
and unknown `package.json` fields are skipped or excluded. The user's absolute
root path is not included in the prompt; only the folder basename is used.

Errors distinguish invalid request, missing workspace, unreadable project,
not configured, busy, rate limited, timeout, incomplete, invalid output, and
generic provider failure. Client cancellation and unloading abort work and
clean up timers/listeners. Late completions cannot write data because this
path has no storage dependency at all.

## Browser Client

The Client uses `React.createElement` through a tiny source binding rather
than JSX, avoiding a syntax transform beyond bundling. esbuild outputs a
CommonJS module wrapped in DSH's single-file `ModuleLoader.load` envelope with
React kept external. `npm run build:check` rebuilds in memory and compares bytes
with the committed artifact.

The panel is registered in `sidebar.panellist` and `main`. It reads native
workspace and session snapshots through DSH hooks, owns transient UI state
(search, edit draft, per-workspace AI drafts, notices), and calls the Host
routes. Entering edit or using an AI draft fills the form only; the user's
explicit save calls native rename and the metadata route.

The sidebar bridge is registered in `shell.overlay`. It owns no native list
copy: it uses a narrow DOM adapter for folder tint and expansion, calling the
native row's own click behavior so DSH keeps owning expansion state. Tint rules
are scoped to native sidebar rows and decorated with CSS `light-dark` colors
for readable light/dark contrast. If the private DOM shape changes, this
adapter is designed to become a no-op without replacing the native sidebar.

The expansion mode is a browser localStorage preference; the ordering
preference is Host-owned so it applies regardless of which window is open.
The AI panel state is in memory only. Locale parity and all runtime translation
keys are validated at build/release check time.

## Compatibility and engineering boundaries

- **Runtime dependencies:** none. Node built-ins are used on the Host; browser
  React comes from DSH. `esbuild` and `eslint` are development-only.
- **Target DSH:** `0.4.0-rc.1` in the declared `<0.5.0` range. Some services,
  paths, DOM markers, and model-call shapes are internal implementation
  surfaces. They are concentrated in `plugin.js`, the route registrations, and
  `src/client/sidebar/bridge.js` to make upgrades reviewable.
- **No fork of DSH:** the app bundle, Electron resources, and profile store are
  not modified by source code in this repository.
- **Privacy:** saved metadata stays in the Host storage domain; no session
  logging is written. AI evidence leaves the Host only through the configured
  DSH model service after a user click. See [SECURITY.md](../SECURITY.md).
- **Testability:** pure logic and HTTP/model boundaries can run without DSH
  by using Node's built-in test runner and fake services. See
  [TESTING.md](TESTING.md) for coverage and limitations.

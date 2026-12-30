# Contributing to Workspace Studio

Issues and focused pull requests are welcome. For a bug, include the DSH version,
operating system, theme, UI language, and concrete reproduction steps without
personal workspace paths, session content, credentials, or API keys.

## Development setup

Requirements: Node.js 22 or newer and npm. The DSH target is `0.4.0-rc.1` in the
`>=0.4.0-rc.1 <0.5.0` range. Runtime code has no third-party dependencies;
development dependencies are only for bundling, linting, and tests.

```sh
npm ci
npm run check
```

There is no need to run a development server. DSH loads the submitted
`dist/client.js`; the Host is loaded directly from `index.js` and ESM modules
under `src/host/`.

## Change workflow

1. Keep Host behavior in `src/host/` and browser behavior in `src/client/`.
2. Never edit `dist/client.js` by hand. Run `npm run build` after changing
   `src/client/`, and commit the regenerated artifact with the source change.
3. Update both `zh` and `en` strings in `src/client/locale.js`; update
   `locale/zh.json` and `locale/en.json` when manifest copy changes.
4. Add or update tests for behavior changes. Use fakes or temporary fixtures;
   tests must not contact a real model provider, touch a real DSH profile, or
   read real user projects.
5. Run `npm run check` and keep the working tree free of unrelated generated
   files.

## Compatibility changes

DSH interfaces used by this project are version-sensitive. If a change updates
a DSH-facing integration, describe the tested DSH version and the new boundaries
in the pull request and keep the README's compatibility notes accurate. Avoid
broad filesystem writes, automatic model calls, or unauthenticated routes.

## Scope and style

Small, reviewable fixes are preferred. Preserve existing data and user choices
when changing storage schemas; add a compatible migration rather than resetting
or deleting records. Keep user-facing text concise and accessible, and avoid
logging project content, prompts, responses, or session bodies.

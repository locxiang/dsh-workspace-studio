# Changelog

All notable changes to Workspace Studio are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and releases use
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-31

First public source release. This version consolidates the previously private
0.1–0.5 line and prepares it for community maintenance.

### Added

- Editable workspace display names, descriptions, and eight accent colors in a
  Workspace Studio panel with search and read-only session statistics.
- Native workspace ordering by recent session activity, with a persisted
  **Recent activity first** / **Native manual order** preference.
- Native sidebar folder tinting and four expansion modes: manual, expanded,
  collapsed, and running only.
- Project-folder links that open the real directory in the system file manager.
- On-demand AI name and description suggestions from a bounded, read-only
  project excerpt, with explicit consent guidance, cancellation, timeout, and
  single-flight protection. Suggestions never save automatically.
- Bilingual Simplified Chinese and English UI.
- Contributor documentation: architecture, data boundaries, manual verification
  notes, contribution guide, security policy, and MIT license.
- Automated build, ESLint checks, release manifest validation, and 33
  `node:test` tests covering AI evidence/privacy, response parsing, storage
  domain validation, HTTP routes, ordering, debouncing, timeouts, cancellation,
  concurrency, and error classification.
- GitHub Actions CI on Node.js 22 and 24.

### Changed

- Refactored the Host into explicit protocol/domain/service/route layers while
  preserving the public DSH plugin entry point and existing stored data.
- Split the browser client into source modules and added a reproducible esbuild
  step that emits the single `dist/client.js` artifact DSH loads.
- Storage schema version 2 adds the ordering preference to the `global`
  settings while retaining profiles written by schema version 1.

### Compatibility

- Tested interactively against DSH Desktop `0.4.0-rc.1`. The declared range is
  `>=0.4.0-rc.1 <0.5.0`.
- Some integrations target DSH client/Host interfaces that are not yet public
  stability contracts. See the compatibility notes in the README before
  upgrading DSH.

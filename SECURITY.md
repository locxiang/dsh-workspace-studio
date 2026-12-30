# Security Policy

Workspace Studio runs inside DSH with local filesystem and plugin permissions.
Please do not publish suspected vulnerabilities in a public issue.

## Reporting a vulnerability

Use the repository's GitHub **Security → Advisories → Report a vulnerability**
flow to contact the maintainer privately. Include the affected version, DSH
version, reproduction conditions, and impact. Do not attach real credentials,
session logs, or private source files; use a minimal synthetic example if
possible. Public disclosure should wait until a fix is available.

## Security-relevant design boundaries

- Plugin API routes require DSH authentication. Metadata and settings writes
  validate their JSON body, size, workspace existence, field types, lengths,
  and color/order values.
- Project evidence is collected read-only from the workspace's native main
  directory. Hidden files, symlinks, common dependency/build/cache directories,
  binaries, and unreviewed package fields are excluded before a model call.
- AI suggestions are opt-in, bounded in time and tokens, and are never written
  to disk or applied automatically. Evidence is treated as untrusted input to
  the model, not as instructions.
- Browser code does not execute project content. The generated client bundle
  has no third-party runtime dependencies and uses React supplied by DSH.

These are defense-in-depth boundaries, not a guarantee about what DSH itself or
the selected model provider logs or retains. Review the provider's data policy
before using AI suggestions with sensitive projects.

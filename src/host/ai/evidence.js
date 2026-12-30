/** Read-only, size-bounded project evidence collection. Never writes to the project. */
import { lstat, readdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { AI_MAX_TOTAL_EXCERPT_CHARS } from '../../shared/protocol.js'

const MAX_FILE_BYTES = 256 * 1024
const MAX_README_CHARS = 5000
const MAX_PACKAGE_CHARS = 2600
const MAX_MANIFEST_CHARS = 1800
const MAX_TOP_ENTRIES = 80
const MAX_NESTED_DIRS = 4
const MAX_NESTED_ENTRIES = 32
const MAX_EXCERPTS = 5
const IGNORED_DIRS = new Set([
  'node_modules', 'bower_components', 'vendor', 'dist', 'build', 'out', 'coverage',
  'bin', 'obj', 'target', '__pycache__', 'venv', 'env', '.venv', 'tmp', 'temp',
  'secrets', 'credentials',
])
const NESTED_DIRS = new Set(['src', 'app', 'lib', 'packages', 'apps', 'modules', 'cmd', 'internal', 'docs'])
const README_NAMES = [
  'readme.md', 'readme.zh-cn.md', 'readme.zh.md', 'readme.txt', 'readme.rst', 'readme',
]
const MANIFEST_NAMES = [
  'package.json', 'pyproject.toml', 'cargo.toml', 'go.mod', 'pom.xml', 'build.gradle',
  'build.gradle.kts', 'composer.json', 'gemfile', 'requirements.txt', 'setup.py', 'setup.cfg',
  'deno.json', 'deno.jsonc', 'mix.exs', 'pubspec.yaml',
]
/** Remove control characters and cap one excerpt before it enters the prompt. */
function cleanExcerpt(value, limit) {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, limit)
}

/** Keep only product-relevant package metadata; never include author, repository, scripts bodies, or config. */
function summarizePackageJson(raw) {
  let value
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const source = /** @type {Record<string, unknown>} */ (value)
  /** @type {Record<string, unknown>} */
  const summary = {}
  for (const key of ['name', 'description', 'type', 'main', 'module']) {
    if (typeof source[key] === 'string') summary[key] = String(source[key]).slice(0, 600)
  }
  if (Array.isArray(source.keywords)) {
    summary.keywords = source.keywords.filter((item) => typeof item === 'string').slice(0, 12)
  }
  if (Array.isArray(source.workspaces)) {
    summary.workspaces = source.workspaces.filter((item) => typeof item === 'string').slice(0, 30)
  } else if (source.workspaces && typeof source.workspaces === 'object' && Array.isArray(source.workspaces.packages)) {
    summary.workspaces = source.workspaces.packages.filter((item) => typeof item === 'string').slice(0, 30)
  }
  if (source.scripts && typeof source.scripts === 'object' && !Array.isArray(source.scripts)) {
    summary.script_names = Object.keys(source.scripts).slice(0, 30)
  }
  /** @type {Record<string, string[]>} */
  const dependencies = {}
  for (const group of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    const entries = source[group]
    if (entries && typeof entries === 'object' && !Array.isArray(entries)) {
      dependencies[group] = Object.keys(entries).slice(0, 80)
    }
  }
  if (Object.keys(dependencies).length > 0) summary.dependency_names = dependencies
  return JSON.stringify(summary, null, 2).slice(0, MAX_PACKAGE_CHARS)
}

/**
 * Read a bounded text file from a regular, non-symlink child of the root.
 * The caller only passes names discovered by readdir, but lstat also protects
 * against a file being replaced by a link before it is read.
 */
async function readChildFile(root, name, kind) {
  const filePath = join(root, name)
  let info
  try {
    info = await lstat(filePath)
  } catch {
    return null
  }
  if (!info.isFile() || info.size > MAX_FILE_BYTES) return null
  let raw
  try {
    raw = await readFile(filePath, 'utf8')
  } catch {
    return null
  }
  if (raw.includes('\u0000')) return null
  if (kind === 'package') return summarizePackageJson(raw)
  return cleanExcerpt(raw, kind === 'readme' ? MAX_README_CHARS : MAX_MANIFEST_CHARS)
}

/**
 * Read a tiny, read-only, privacy-bounded snapshot of one local project.
 * Hidden entries, dependency/build trees, common sensitive directories, binary
 * files, and symlinks are omitted. No file is modified.
 * @param {string} root - workspace directory supplied by the native registry.
 * @returns {Promise<{ folderName: string, entries: string[], nestedEntries: string[], excerpts: { name: string, text: string }[], sources: string[], truncated: boolean }>} evidence.
 */
export async function collectWorkspaceEvidence(root) {
  if (typeof root !== 'string' || root.length === 0) throw new Error('project root is missing')
  const info = await lstat(root)
  if (!info.isDirectory()) throw new Error('project root is not a readable directory')
  const all = await readdir(root, { withFileTypes: true })
  const usable = all.filter((entry) => {
    if (entry.name.startsWith('.')) return false
    if (entry.isSymbolicLink()) return false
    if (entry.isDirectory()) return !IGNORED_DIRS.has(entry.name.toLowerCase())
    return entry.isFile()
  }).sort((left, right) => {
    if (left.isDirectory() !== right.isDirectory()) return left.isDirectory() ? -1 : 1
    return left.name.localeCompare(right.name)
  })
  const entries = usable.slice(0, MAX_TOP_ENTRIES).map((entry) => entry.name + (entry.isDirectory() ? '/' : ''))
  const truncated = usable.length > entries.length

  const lowerNames = new Map(usable.filter((entry) => entry.isFile()).map((entry) => [entry.name.toLowerCase(), entry.name]))
  /** @type {{ name: string, kind: 'readme' | 'package' | 'manifest' }[]} */
  const candidates = []
  for (const lower of README_NAMES) {
    const actual = lowerNames.get(lower)
    if (actual !== undefined) {
      candidates.push({ name: actual, kind: 'readme' })
      break
    }
  }
  for (const lower of MANIFEST_NAMES) {
    const actual = lowerNames.get(lower)
    if (actual !== undefined) {
      candidates.push({ name: actual, kind: lower === 'package.json' ? 'package' : 'manifest' })
      if (candidates.length >= MAX_EXCERPTS) break
    }
  }

  /** @type {{ name: string, text: string }[]} */
  const excerpts = []
  let budget = AI_MAX_TOTAL_EXCERPT_CHARS
  for (const candidate of candidates) {
    if (excerpts.length >= MAX_EXCERPTS || budget < 160) break
    const raw = await readChildFile(root, candidate.name, candidate.kind)
    if (raw === null || raw.trim().length === 0) continue
    const text = raw.slice(0, Math.min(budget, candidate.kind === 'readme' ? MAX_README_CHARS : candidate.kind === 'package' ? MAX_PACKAGE_CHARS : MAX_MANIFEST_CHARS))
    if (text.trim().length === 0) continue
    excerpts.push({ name: candidate.name, text })
    budget -= text.length
  }

  /** @type {string[]} */
  const nestedEntries = []
  for (const entry of usable.filter((item) => item.isDirectory() && NESTED_DIRS.has(item.name.toLowerCase())).slice(0, MAX_NESTED_DIRS)) {
    let children
    try {
      children = await readdir(join(root, entry.name), { withFileTypes: true })
    } catch {
      continue
    }
    for (const child of children) {
      if (nestedEntries.length >= MAX_NESTED_ENTRIES) break
      if (child.name.startsWith('.') || child.isSymbolicLink()) continue
      if (child.isDirectory() && IGNORED_DIRS.has(child.name.toLowerCase())) continue
      if (!child.isFile() && !child.isDirectory()) continue
      nestedEntries.push(`${entry.name}/${child.name}${child.isDirectory() ? '/' : ''}`)
    }
    if (nestedEntries.length >= MAX_NESTED_ENTRIES) break
  }

  if (entries.length === 0 && excerpts.length === 0) throw new Error('project has no readable visible entries')
  return {
    folderName: basename(root) || root,
    entries,
    nestedEntries,
    excerpts,
    sources: excerpts.map((item) => item.name),
    truncated,
  }
}

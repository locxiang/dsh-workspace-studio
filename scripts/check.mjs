/**
 * Release checks that do not need DSH or a browser: manifest/file integrity,
 * bilingual dictionary parity, and every runtime string key referenced by source.
 * Build freshness is checked separately by `npm run build:check`.
 */
import assert from 'node:assert/strict'
import { access, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const fromRoot = (...parts) => path.join(root, ...parts)
const pkg = JSON.parse(await readFile(fromRoot('package.json'), 'utf8'))

async function exists(target) {
  try {
    await access(target)
    return true
  } catch {
    return false
  }
}

async function sourceFiles(directory) {
  return (await readdir(directory, { withFileTypes: true })).flatMap((entry) => {
    const target = path.join(directory, entry.name)
    return entry.isDirectory() ? [] : entry.name.endsWith('.js') ? [target] : []
  })
}

assert.equal(pkg.name, 'dsh-workspace-studio')
assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
assert.equal(pkg.license, 'MIT')
assert.equal(pkg.type, 'module')
assert.equal(pkg.exports['./client'], './dist/client.js')
assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
assert.ok(pkg.engines?.node && pkg.engines?.dsh, 'Node and DSH engine ranges must be explicit')
for (const field of ['description', 'author', 'homepage', 'repository', 'bugs', 'keywords']) {
  assert.ok(field in pkg, `package.json is missing ${field}`)
}
for (const script of ['build', 'build:check', 'lint', 'test', 'check']) {
  assert.ok(typeof pkg.scripts?.[script] === 'string', `package.json is missing script ${script}`)
}

for (const entry of pkg.files) {
  if (entry.includes('*')) {
    const [directory, pattern] = entry.split('/')
    const regex = new RegExp('^' + pattern.replaceAll('.', '\\.').replaceAll('*', '.*') + '$')
    const matches = (await readdir(fromRoot(directory))).filter((name) => regex.test(name))
    assert.ok(matches.length > 0, `files pattern ${entry} matched nothing`)
  } else {
    assert.ok(await exists(fromRoot(entry)), `files entry ${entry} is missing`)
  }
}

const patch = await readFile(fromRoot(pkg.dsh.bundle.patch), 'utf8')
assert.ok(patch.includes('name: dsh-workspace-studio'), 'bundle patch must name the package')
assert.ok((await readFile(fromRoot('icon.svg'), 'utf8')).includes('<svg'))
assert.ok(await exists(fromRoot('LICENSE')), 'LICENSE is missing')
assert.ok(await exists(fromRoot('CHANGELOG.md')), 'CHANGELOG.md is missing')

const { STRINGS } = await import(pathToFileURL(fromRoot('src/client/locale.js')).href)
const { MODE_LABEL_KEYS, PALETTE } = await import(pathToFileURL(fromRoot('src/client/constants.js')).href)
const { AI_ERROR_KEYS, ERROR_KEYS } = await import(pathToFileURL(fromRoot('src/client/errors.js')).href)
const keys = Object.keys(STRINGS.zh).sort()
assert.deepEqual(Object.keys(STRINGS.en).sort(), keys, 'Chinese and English dictionaries must have identical keys')
for (const language of ['zh', 'en']) {
  const manifest = JSON.parse(await readFile(fromRoot('locale', `${language}.json`), 'utf8'))
  assert.ok(manifest.meta?.title && manifest.meta?.description, `${language}.json must describe the plugin`)
  for (const [key, value] of Object.entries(STRINGS[language])) {
    assert.equal(typeof value, 'string', `${language}.${key} must be a string`)
    assert.ok(value.trim().length > 0, `${language}.${key} must not be empty`)
    const open = (value.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort()
    const reference = (STRINGS.zh[key].match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort()
    assert.deepEqual(open, reference, `placeholders differ for ${key}`)
  }
}

const referenced = new Set([
  ...Object.values(MODE_LABEL_KEYS),
  ...Object.values(ERROR_KEYS),
  ...Object.values(AI_ERROR_KEYS),
  ...PALETTE.map((color) => color.labelKey),
  /* Keys selected by inline ternaries and fallbacks, which a literal t('key') scan cannot see. */
  'orderRecent', 'orderManual', 'refreshing', 'refresh', 'saving', 'save',
  'metadataSaveFailed', 'aiFailed',
])
for (const directory of ['src/client', 'src/client/sidebar']) {
  for (const file of await sourceFiles(fromRoot(directory))) {
    const source = await readFile(file, 'utf8')
    for (const match of source.matchAll(/\bt\(\s*'([^']+)'/g)) referenced.add(match[1])
  }
}
const missing = [...referenced].filter((key) => !(key in STRINGS.zh) || !(key in STRINGS.en))
assert.deepEqual(missing, [], `runtime translation keys missing: ${missing.join(', ')}`)
assert.ok(referenced.size >= 100, 'translation reference scan unexpectedly found too few keys')

const hostEntry = await import(pathToFileURL(fromRoot('index.js')).href)
assert.equal(typeof hostEntry.apply, 'function')
assert.ok(Array.isArray(hostEntry.inject) && hostEntry.inject.includes('storageDomain'))
assert.equal(hostEntry.name, 'workspace-studio')

console.log(
  `Checks passed: ${pkg.name}@${pkg.version}, ${keys.length} bilingual keys, `
  + `${referenced.size} referenced runtime strings, manifest/files valid.`,
)

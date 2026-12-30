import assert from 'node:assert/strict'
import { test } from 'node:test'
import { domainSpec, normalizeProfile, normalizeSettings } from '../src/host/domain.js'
import { fakeRequest } from './support/fakes.mjs'

test('profile schema round-trips valid records and drops unknown fields', () => {
  const valid = { description: 'A workspace', color: 'blue', updatedAt: '2026-12-30T00:00:00.000Z', extra: true }
  const parsed = normalizeProfile(valid)
  assert.deepEqual(parsed, { description: 'A workspace', color: 'blue', updatedAt: valid.updatedAt })
  assert.equal('extra' in parsed, false)
  assert.deepEqual(profileSchema().parse(valid), parsed)
  assert.equal(profileSchema().safeParse(valid).success, true)
  for (const invalid of [null, [], {}, { description: 1, color: null, updatedAt: valid.updatedAt },
    { ...valid, color: 'magenta' }, { ...valid, description: 'x'.repeat(241) }, { ...valid, updatedAt: '' }]) {
    const result = domainSpec.tables.profiles.valueSchema.safeParse(invalid)
    assert.equal(result.success, false)
  }
})

function profileSchema() {
  return domainSpec.tables.profiles.valueSchema
}

test('settings schema accepts only recent or manual and has a recent default', () => {
  assert.deepEqual(normalizeSettings({ orderBy: 'recent', extra: 'drop' }), { orderBy: 'recent' })
  assert.deepEqual(normalizeSettings({ orderBy: 'manual' }), { orderBy: 'manual' })
  assert.deepEqual(domainSpec.global.initial, { orderBy: 'recent' })
  for (const invalid of [null, [], {}, { orderBy: 'newest' }, { orderBy: null }]) {
    assert.equal(domainSpec.global.schema.safeParse(invalid).success, false)
  }
})

test('storage domain is versioned with explicit v1 compatibility', () => {
  assert.equal(domainSpec.name, 'workspace_studio')
  assert.equal(domainSpec.version, 2)
  assert.deepEqual(domainSpec.compatibleVersions, [1])
  assert.deepEqual(Object.keys(domainSpec.tables), ['profiles'])
})

test('body limit rejects oversized requests before parsing', async () => {
  const { readJsonObject } = await import('../src/host/http.js')
  await assert.rejects(readJsonObject(fakeRequest('POST', 'x'.repeat(32 * 1024 + 1))), (error) => error.code === 'body-too-large')
  await assert.rejects(readJsonObject(fakeRequest('POST', '{broken')), (error) => error.code === 'invalid-json')
  await assert.rejects(readJsonObject(fakeRequest('POST', '[]')), (error) => error.code === 'invalid-body')
})

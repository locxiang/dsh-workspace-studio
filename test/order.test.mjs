import assert from 'node:assert/strict'
import { test } from 'node:test'
import { orderWorkspaceIds, workspaceActivityTime } from '../src/host/activity/order.js'

const workspaces = [
  { id: 'alpha', sessionIds: ['a1', 'a2'], createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'beta', sessionIds: ['b1'], createdAt: '2026-06-01T00:00:00.000Z' },
  { id: 'gamma', sessionIds: [], createdAt: '2026-03-01T00:00:00.000Z' },
  { id: 'empty', createdAt: 'not-a-date' },
]

test('a workspace ranks by its newest session activity, not creation time', () => {
  const t1 = Date.parse('2026-02-01T00:00:00.000Z')
  const t2 = Date.parse('2026-07-01T00:00:00.000Z')
  const t3 = Date.parse('2026-06-15T00:00:00.000Z')
  const activity = new Map([['a1', t1], ['a2', t2], ['b1', t3]])
  assert.equal(workspaceActivityTime(workspaces[0], activity), t2)
  assert.equal(workspaceActivityTime(workspaces[1], activity), t3)
  assert.equal(workspaceActivityTime(workspaces[2], activity), Date.parse('2026-03-01T00:00:00.000Z'))
})

test('workspaces sort newest first and keep registry order on equal activity', () => {
  const t = Date.parse('2026-07-01T00:00:00.000Z')
  const activity = new Map([['a1', Date.parse('2026-02-01T00:00:00.000Z')], ['a2', t], ['b1', Date.parse('2026-06-15T00:00:00.000Z')]])
  const input = workspaces.map((workspace) => ({ ...workspace }))
  const before = input.map((workspace) => workspace.id)
  const ordered = orderWorkspaceIds(input, activity)
  assert.deepEqual(ordered, ['alpha', 'beta', 'gamma', 'empty'])
  assert.deepEqual(input.map((workspace) => workspace.id), before)

  const tie = new Map([['a1', t], ['a2', t], ['b1', t]])
  assert.deepEqual(orderWorkspaceIds(input, tie), ['alpha', 'beta', 'gamma', 'empty'])
})

test('missing or non-finite session timestamps fall back safely without mutating inputs', () => {
  const activity = new Map([['a1', Number.NaN], ['a2', Infinity], ['b1', Date.parse('2026-07-01T00:00:00.000Z')]])
  assert.equal(workspaceActivityTime(workspaces[0], activity), Date.parse('2026-01-01T00:00:00.000Z'))
  assert.equal(workspaceActivityTime(workspaces[3], activity), 0)
  assert.equal(workspaceActivityTime({ id: 'other' }, activity), 0)
  assert.deepEqual(orderWorkspaceIds(workspaces, activity), ['beta', 'gamma', 'alpha', 'empty'])
})

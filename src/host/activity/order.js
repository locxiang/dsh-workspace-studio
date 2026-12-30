/**
 * Pure activity ordering for Workspace Studio.
 *
 * A Workspace's recency is the newest DSH Session activity among its members.
 * DSH defines that activity timestamp as the later of the Session's creation
 * and its last user-authored prompt. Rename, colour, description, expansion
 * and AI-draft operations deliberately do not take part: those are interface
 * actions, not new work in the project.
 */

/**
 * Return the timestamp used to rank one Workspace.
 * @param {{ sessionIds?: readonly string[], createdAt?: string }} workspace - registry projection.
 * @param {ReadonlyMap<string, number>} activityBySession - Session activity in epoch milliseconds.
 * @returns {number} activity time, or the Workspace creation time when it has no known Session.
 */
export function workspaceActivityTime(workspace, activityBySession) {
  let latest = Number.NaN
  for (const id of workspace.sessionIds ?? []) {
    const value = activityBySession.get(String(id))
    if (typeof value === 'number' && Number.isFinite(value)) {
      latest = Number.isFinite(latest) ? Math.max(latest, value) : value
    }
  }
  if (Number.isFinite(latest)) return latest
  const created = typeof workspace.createdAt === 'string' ? Date.parse(workspace.createdAt) : Number.NaN
  return Number.isFinite(created) ? created : 0
}

/**
 * Compute the newest-first Workspace id order. Equal activity timestamps keep
 * their current relative order, so a tie never shuffles the user's list.
 * @param {readonly { id: string, sessionIds?: readonly string[], createdAt?: string }[]} workspaces - registry order.
 * @param {ReadonlyMap<string, number>} activityBySession - Session activity in epoch milliseconds.
 * @returns {string[]} desired Workspace ids in registry order.
 */
export function orderWorkspaceIds(workspaces, activityBySession) {
  return workspaces
    .map((workspace, index) => ({
      id: String(workspace.id),
      index,
      time: workspaceActivityTime(workspace, activityBySession),
    }))
    .sort((left, right) => (right.time - left.time) || (left.index - right.index))
    .map((entry) => entry.id)
}

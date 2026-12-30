/** Stable error codes from profile routes, mapped to localized user feedback. */
export const ERROR_KEYS = {
  'workspace-not-found': 'workspaceGone',
  'invalid-workspace': 'workspaceGone',
  'invalid-description': 'metadataSaveFailed',
  'description-too-long': 'metadataSaveFailed',
  'invalid-color': 'metadataSaveFailed',
  'body-too-large': 'metadataSaveFailed',
  'storage-failed': 'metadataSaveFailed',
};
export const AI_ERROR_KEYS = {
  'workspace-not-found': 'workspaceGone',
  'project-unreadable': 'aiNoProject',
  'ai-timeout': 'aiTimeout',
  'ai-rate-limit': 'aiRateLimited',
  'ai-busy': 'aiBusy',
  'ai-not-configured': 'aiNotConfigured',
  'ai-incomplete': 'aiIncomplete',
  'ai-invalid-output': 'aiInvalidOutput',
  'ai-failed': 'aiFailed',
};


/** Translate a failed profile request without exposing raw server text. */
export function errorText(t, payload) {
  const code = payload && payload.error && typeof payload.error.code === 'string' ? payload.error.code : '';
  const key = ERROR_KEYS[code];
  return t(key || 'metadataSaveFailed');
}


/** Translate an AI failure code to an actionable localized message. */
export function aiErrorText(t, code) {
  return t(typeof code === 'string' && AI_ERROR_KEYS[code] ? AI_ERROR_KEYS[code] : 'aiFailed');
}

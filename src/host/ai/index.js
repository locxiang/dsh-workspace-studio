/** Public surface of the AI module: bounded evidence, prompt construction, safe parsing. */
export { AI_SYSTEM_PROMPT, buildAiUserPrompt } from './prompt.js'
export { collectWorkspaceEvidence } from './evidence.js'
export { normalizeAiTitle, normalizeAiDescription, parseAiSuggestion } from './suggestion.js'

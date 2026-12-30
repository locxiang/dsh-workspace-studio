/**
 * AI suggestion endpoint. The model and registry are injected; this module
 * owns request validation, concurrency, cancellation, timeout, and safe output
 * validation. It never writes profiles, project files, or session history.
 */
import { AI_MAX_OUTPUT_TOKENS, AI_TIMEOUT_MS, MAX_WORKSPACE_ID } from '../../shared/protocol.js'
import { AI_SYSTEM_PROMPT, buildAiUserPrompt, collectWorkspaceEvidence, parseAiSuggestion } from '../ai/index.js'
import { fail, readJsonObject, sendJson } from '../http.js'

const SUGGEST_ROUTE = '/workspace-studio/api/suggest'

/**
 * Create one endpoint instance with bounded single-flight analysis state.
 * @param {object} deps - registry, model services, logger and optional test timeout.
 */
export function createSuggestionHandler({ registry, ai, logger, timeoutMs = AI_TIMEOUT_MS }) {
  let activeAnalyses = 0
  const controllers = new Set()

  const sendModelFailure = (res, error) => {
    const code = error && typeof error.code === 'string' ? error.code : ''
    if (code === 'RATE_LIMIT') {
      fail(res, 429, 'ai-rate-limit', 'The model provider is rate-limiting requests. Try again later.')
    } else if (code === 'AUTH' || code === 'NO_ADAPTER' || code === 'NO_MODEL') {
      fail(res, 503, 'ai-not-configured', 'The selected default model is not available. Check DSH model settings.')
    } else {
      fail(res, 502, 'ai-failed', 'The model could not produce a workspace profile.')
    }
  }

  async function handler(req, res) {
    if (req.method !== 'POST') {
      res.setHeader('allow', 'POST')
      fail(res, 405, 'method-not-allowed', 'Only POST is supported.')
      return
    }
    let body
    try {
      body = await readJsonObject(req)
    } catch (error) {
      if (error && error.code === 'body-too-large') {
        fail(res, 413, 'body-too-large', 'The request body is too large.')
      } else {
        fail(res, 400, 'invalid-request', 'The request body must be a JSON object.')
      }
      return
    }
    const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
    if (workspaceId.length === 0 || workspaceId.length > MAX_WORKSPACE_ID) {
      fail(res, 400, 'invalid-workspace', 'A valid workspace id is required.')
      return
    }
    const workspace = registry.get(workspaceId)
    if (workspace === undefined) {
      fail(res, 404, 'workspace-not-found', 'That workspace no longer exists.')
      return
    }
    if (activeAnalyses > 0) {
      fail(res, 429, 'ai-busy', 'Another project analysis is already running.')
      return
    }

    const language = body.language === 'zh' ? 'zh' : 'en'
    activeAnalyses += 1
    const controller = new AbortController()
    controllers.add(controller)
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeoutMs)
    timer.unref?.()
    const onClose = () => {
      if (!res.writableEnded) controller.abort()
    }
    res.once('close', onClose)
    try {
      let evidence
      try {
        /* A registry Workspace record owns an environment rather than a
           path field; its default environment names the main directory. */
        const projectPath = registry.environments.mainDirectory(workspace.defaultEnvironmentId)
        evidence = await collectWorkspaceEvidence(projectPath)
      } catch (error) {
        logger?.warn?.('workspace-studio AI evidence unavailable: %s', String(error?.message ?? error))
        fail(res, 422, 'project-unreadable', 'No readable local project files are available for analysis.')
        return
      }

      let selection
      try {
        selection = ai.agentDefaultModel.currentSelection()
      } catch {
        selection = undefined
      }
      const provider = selection && typeof selection.provider === 'string' ? selection.provider : ''
      const model = selection && typeof selection.model === 'string' ? selection.model : ''
      if (provider.length === 0 || model.length === 0) {
        fail(res, 503, 'ai-not-configured', 'No default model is configured in DSH.')
        return
      }

      let call
      try {
        call = await ai.llm.prepareCall(
          { provider, model, maxTokens: AI_MAX_OUTPUT_TOKENS },
          controller.signal,
          (controls, info) => {
            const lowest = info.reasoning?.efforts?.[0]
            return lowest === undefined ? controls : { ...controls, reasoningEffort: lowest.id }
          },
        )
      } catch (error) {
        if (timedOut) fail(res, 504, 'ai-timeout', 'The model took too long to respond.')
        else if (!controller.signal.aborted) sendModelFailure(res, error)
        return
      }

      let text = ''
      let finish
      try {
        const stream = call.stream({
          ...call.config,
          system: AI_SYSTEM_PROMPT,
          messages: [{
            role: 'user',
            content: [{ type: 'text', text: buildAiUserPrompt(evidence, language) }],
          }],
          signal: controller.signal,
        })
        for await (const chunk of stream) {
          if (chunk.type === 'text-delta') text += chunk.text
          else if (chunk.type === 'finish') finish = chunk.reason
        }
      } catch (error) {
        if (timedOut) fail(res, 504, 'ai-timeout', 'The model took too long to respond.')
        else if (!controller.signal.aborted) sendModelFailure(res, error)
        return
      }

      if (timedOut) {
        fail(res, 504, 'ai-timeout', 'The model took too long to respond.')
        return
      }
      if (finish === undefined || finish.kind === 'aborted') {
        if (!controller.signal.aborted) fail(res, 502, 'ai-failed', 'The model call was interrupted.')
        return
      }
      if (finish.kind === 'error') {
        const code = typeof finish.failure?.code === 'string' ? finish.failure.code : ''
        sendModelFailure(res, { code })
        return
      }
      if (finish.kind === 'max-tokens') {
        fail(res, 502, 'ai-incomplete', 'The model output was incomplete. Try again.')
        return
      }
      if (finish.kind !== 'stop') {
        fail(res, 502, 'ai-failed', 'The model did not finish a workspace profile.')
        return
      }

      const suggestion = parseAiSuggestion(text)
      if (suggestion === null) {
        fail(res, 502, 'ai-invalid-output', 'The model response was not a valid name and description.')
        return
      }
      sendJson(res, 200, { ok: true, suggestion: { ...suggestion, sources: evidence.sources } })
    } catch (error) {
      logger?.warn?.('workspace-studio AI route failed: %s', String(error?.code ?? error?.name ?? 'unknown'))
      fail(res, 502, 'ai-failed', 'The model could not produce a workspace profile.')
    } finally {
      clearTimeout(timer)
      res.off('close', onClose)
      controllers.delete(controller)
      activeAnalyses -= 1
    }
  }

  function dispose() {
    for (const controller of controllers) controller.abort()
    controllers.clear()
  }

  /** Register the handler under the authenticated web server effect. */
  function register(scope) {
    return scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: SUGGEST_ROUTE,
      auth: 'required',
      handler,
    }), 'workspace-studio: suggest a workspace profile with AI')
  }

  return { handler, dispose, register }
}

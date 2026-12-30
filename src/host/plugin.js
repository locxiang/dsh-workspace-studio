/**
 * Host composition root for Workspace Studio.
 *
 * Display names remain native Workspace titles. This plugin owns only optional
 * descriptions, colors, and ordering preferences in a validated storage
 * domain. Optional web, activity-sorting, and model capabilities are injected
 * separately so CLI-only profiles can still load the plugin.
 */

import { TABLE, domainSpec } from './domain.js'
import { registerActivitySorter } from './activity/sorter.js'
import { registerProfileRoutes } from './routes/profiles.js'
import { createSuggestionHandler } from './routes/suggest.js'

export const name = 'workspace-studio'
export const inject = ['storageDomain']

/**
 * Open the plugin-owned domain and compose its optional capabilities.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @returns {Promise<void>} resolves after the domain opens.
 */
export async function apply(ctx) {
  const domain = await ctx.storageDomain.open(domainSpec)
  ctx.effect(() => () => domain.close(), 'workspace-studio: close own metadata domain')
  const profiles = domain.table(TABLE)
  const settings = domain.global

  ctx.inject(['webServer', 'workspaceRegistry'], (scoped) => {
    const registry = scoped.workspaceRegistry
    registerProfileRoutes({
      scope: scoped,
      profiles,
      settings,
      registry,
      logger: ctx.logger,
    })

    registerActivitySorter(scoped, settings)

    /* Model services are optional. Without them profile routes remain usable
       and the AI endpoint reports that no model is configured. */
    scoped.inject(['llm', 'agentDefaultModel'], (ai) => {
      const endpoint = createSuggestionHandler({
        registry,
        ai,
        logger: ctx.logger,
      })
      ai.effect(() => () => endpoint.dispose(), 'workspace-studio: cancel AI analyses on unload')
      endpoint.register(ai)
    })
  })
}

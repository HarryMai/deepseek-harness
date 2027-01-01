/** Agent Mode and Creator mode offer different plugin development tools. */
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { expect, it } from 'vitest'
import { fixtureUserPrompts, launchWebScaffold } from './scaffold.ts'
import { connectFreshWorkspace, newEnglishPage } from './support.ts'

const CUSTOMIZATION_INTENT = 'You help the user customize DeepSeek Harness itself.'

it.each([
  ['ptc', 'creator-persona'],
  ['cordis', 'creator-dynamic-tools'],
] as const)('exposes the plugin development tools and persona for %s', async (preset, scenario) => {
  const fixture = fileURLToPath(new URL(`../../../snapshots/web/${scenario}/session.v4.jsonl`, import.meta.url))
  const scaffold = await launchWebScaffold({
    replayFixture: fixture, compareReplaySession: true, paceMs: 10,
    actionCards: true, agentPresets: { default: preset },
  })
  try {
    const browser = await chromium.launch()
    try {
      const page = await newEnglishPage(browser)
      await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
      await page.waitForSelector('[class*="frame"]', { timeout: 30_000 })
      await connectFreshWorkspace(page, scaffold.workspaceCwd)
      const prompts = fixtureUserPrompts(await readFile(fixture, 'utf8'))
      expect(prompts).toHaveLength(1)
      const settled = scaffold.whenTurnSettled()
      const composer = page.locator('[data-composer-input][contenteditable="true"]').last()
      await composer.fill(prompts[0]!)
      await composer.press('Enter')
      const sessionId = await settled
      const agent = scaffold.ctx.agents.get(sessionId)
      if (agent === undefined) throw new Error('Preset session is missing')
      expect(agent.session.header.agentPreset).toBe(preset)
      const system = agent.session.deriveMessages().find(message => message.role === 'system')
      if (system === undefined) throw new Error('Preset request has no system prompt')
      // Each section is its own text block; adapters join them with blank lines.
      const prompt = system.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n\n')
      if (preset === 'cordis') {
        expect(prompt.split(CUSTOMIZATION_INTENT)).toHaveLength(2)
        const assembly = await scaffold.ctx.systemPrompt.assemble({ scope: agent })
        expect(assembly.tools.map(tool => tool.name)).toEqual(expect.arrayContaining(['cordis_define', 'cordis_run']))
      } else {
        expect(prompt).not.toContain(CUSTOMIZATION_INTENT)
        expect(prompt).toContain('tools.cordis_inspect:')
        expect(prompt).toContain('tools.plugin_manager:')
        expect(prompt).not.toContain('tools.cordis_define:')
      }
      const catalog = agent.session.snapshotEvents().flatMap(event =>
        event.type === 'user/message' && event.data.source.kind === 'skill-catalog'
          ? event.data.source.entries.map(entry => entry.name) : [])
      expect(catalog).toContain('dsh-doc')
      expect(catalog.includes('official-plugins')).toBe(preset === 'ptc')
      expect(catalog.includes('personalized-pages')).toBe(preset === 'ptc')
      expect(agent.session.snapshotEvents().filter(event => event.type === 'tool/call')).toEqual([])
      await page.getByText('READY', { exact: true }).waitFor()
    } finally {
      await browser.close()
    }
  } finally {
    await scaffold.close()
  }
})

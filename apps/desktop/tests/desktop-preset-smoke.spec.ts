import { describe, expect, it } from 'vitest'
import { assertDesktopSmokePresetsReady, desktopSmokePresetProblems } from '../scripts/desktop-preset-smoke.mjs'

const readyRoster = {
  presets: ['ptc', 'chat', 'standard', 'minimal', 'cordis'].map(id => ({ id })),
}

describe('desktop preset smoke guard', () => {
  it('accepts all five built-in presets when they are ready', () => {
    expect(desktopSmokePresetProblems(readyRoster)).toEqual([])
    expect(() => { assertDesktopSmokePresetsReady(readyRoster) }).not.toThrow()
  })

  it.each(['cordis', 'chat', 'standard', 'minimal'])('reports a missing %s preset', (id) => {
    const roster = { presets: readyRoster.presets.filter(row => row.id !== id) }
    expect(desktopSmokePresetProblems(roster)).toEqual([`${id}: missing`])
    expect(() => { assertDesktopSmokePresetsReady(roster) }).toThrow(`${id}: missing`)
  })

  it('reports a preset waiting for subprocess', () => {
    const roster = {
      presets: readyRoster.presets.map(row => row.id === 'ptc'
        ? { ...row, broken: 'waiting for subprocess' }
        : row),
    }
    expect(desktopSmokePresetProblems(roster)).toEqual(['ptc: waiting for subprocess'])
    expect(() => { assertDesktopSmokePresetsReady(roster) }).toThrow('ptc: waiting for subprocess')
  })
})

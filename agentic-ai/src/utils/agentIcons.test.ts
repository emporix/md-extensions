import { describe, expect, it } from 'vitest'
import { iconMap } from './agentHelpers'
import { agentIconKeys, fitRoot, svgIconMap, withUniqueIds } from './agentIcons'

describe('agentIconKeys', () => {
  it('lists the Font Awesome keys first, then the custom ones', () => {
    expect(agentIconKeys()).toEqual([
      ...Object.keys(iconMap),
      'human-robot-idea',
      'robot-checklist',
    ])
  })

  it('has no key in both maps', () => {
    const keys = agentIconKeys()
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('fitRoot', () => {
  it('drops the root width and height and sizes the icon 1em square', () => {
    const svg = fitRoot(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" width="64" height="64"><rect width="5" height="5"/></svg>'
    )
    expect(svg).toBe(
      '<svg style="width:1em;height:1em;display:block" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="5" height="5"/></svg>'
    )
  })
})

describe('withUniqueIds', () => {
  it('suffixes every id and every reference to it', () => {
    expect(
      withUniqueIds('<mask id="cut"></mask><g mask="url(#cut)"></g>', 'r1')
    ).toBe('<mask id="cut-r1"></mask><g mask="url(#cut-r1)"></g>')
  })
})

describe('svgIconMap', () => {
  it('holds single-colour icons that take the text colour', () => {
    for (const svg of Object.values(svgIconMap)) {
      expect(svg).toContain('fill="currentColor"')
      expect(svg).toContain('aria-hidden="true"')
      expect(svg).not.toMatch(/<svg\b[^>]*\s(?:width|height)=/)
    }
  })
})

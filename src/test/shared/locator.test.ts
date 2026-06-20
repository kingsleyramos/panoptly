import { describe, it, expect, beforeEach } from 'vitest'
import { cssPath, relativePoint, absolutePoint } from '../../shared/locator'

describe('cssPath', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('returns empty for null / non-elements', () => {
    expect(cssPath(null)).toBe('')
  })

  it('prefers a unique id', () => {
    document.body.innerHTML = `<div id="hero"><span>x</span></div>`
    const span = document.querySelector('#hero span')!
    // walks up to the id-bearing ancestor
    expect(cssPath(span)).toBe('#hero > span')
  })

  it('uses just #id when the element itself has one', () => {
    document.body.innerHTML = `<button id="go">Go</button>`
    expect(cssPath(document.querySelector('#go'))).toBe('#go')
  })

  it('disambiguates same-tag siblings with nth-of-type', () => {
    document.body.innerHTML = `<ul id="list"><li>a</li><li>b</li><li>c</li></ul>`
    const third = document.querySelectorAll('#list li')[2]
    expect(cssPath(third)).toBe('#list > li:nth-of-type(3)')
  })

  it('produces a path that re-resolves to the same element', () => {
    document.body.innerHTML = `
      <main><section><p>one</p><p>two</p></section></main>`
    const target = document.querySelectorAll('p')[1]
    const path = cssPath(target)
    expect(document.querySelector(path)).toBe(target)
  })

  it('escapes ids with special characters', () => {
    document.body.innerHTML = `<div id="a.b:c"></div>`
    const path = cssPath(document.querySelector('div'))
    // the escaped path must resolve back to the element
    expect(document.querySelector(path)).toBe(document.querySelector('div'))
  })
})

describe('relativePoint / absolutePoint', () => {
  const rect = { left: 100, top: 50, width: 200, height: 80 }

  it('round-trips a point through fractions', () => {
    const { relX, relY } = relativePoint(rect, 150, 70)
    expect(relX).toBeCloseTo(0.25)
    expect(relY).toBeCloseTo(0.25)
    const { x, y } = absolutePoint(rect, relX, relY)
    expect(x).toBeCloseTo(150)
    expect(y).toBeCloseTo(70)
  })

  it('maps the same fraction onto a differently-sized follower box', () => {
    const { relX, relY } = relativePoint(rect, 200, 90) // center-ish of leader box
    const followerRect = { left: 0, top: 0, width: 400, height: 160 }
    const { x, y } = absolutePoint(followerRect, relX, relY)
    expect(x).toBeCloseTo(relX * 400)
    expect(y).toBeCloseTo(relY * 160)
  })

  it('falls back to center for zero-size boxes', () => {
    expect(relativePoint({ left: 0, top: 0, width: 0, height: 0 }, 5, 5)).toEqual({
      relX: 0.5,
      relY: 0.5,
    })
  })
})

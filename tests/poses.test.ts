import { describe, expect, it } from 'vitest'
import { POSES, armTouchesFace, type Emotion } from '../src/components/shalabaiPoses'

describe('Shalabai poses', () => {
  for (const e of Object.keys(POSES) as Emotion[]) {
    it(`${e}: hands never touch the face`, () => {
      const p = POSES[e]
      expect(armTouchesFace(p.armL)).toBe(false)
      // an arm drawn behind the head cannot cover the face
      if (!p.behindR) expect(armTouchesFace(p.armR)).toBe(false)
    })
  }
  it('the old "moustache" crossed-arms pose would fail the check', () => {
    // arms crossed at mouth height (the bug from the first version, moved into the new frame)
    expect(armTouchesFace('M 86 238 Q 110 200 214 176')).toBe(true)
  })
})

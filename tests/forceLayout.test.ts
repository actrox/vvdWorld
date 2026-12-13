import { describe, expect, it } from 'vitest'
import { layoutDenseGraph } from '@/lib/forceLayout'

describe('dense graph layout', () => {
  const entries = Array.from({ length: 64 }, (_, index) => ({
    id: String(index),
    title: `Entry ${index}`,
    type: index % 2 ? 'character' : 'location',
  }))

  it('keeps every node on the canvas with enough room for its portrait', () => {
    for (const focus of [null, '0']) {
      const layout = layoutDenseGraph(entries, focus, 1800, 1800)
      const points = Object.values(layout)
      expect(points).toHaveLength(entries.length)
      for (const [index, point] of points.entries()) {
        expect(Math.min(point.x, point.y, 1800 - point.x, 1800 - point.y)).toBeGreaterThan(48)
        for (const other of points.slice(index + 1)) {
          expect(Math.hypot(point.x - other.x, point.y - other.y)).toBeGreaterThan(96)
        }
      }
      if (focus) expect(layout[focus]).toEqual({ x: 900, y: 900 })
    }
  })

  it('keeps node positions stable when the input order changes', () => {
    const first = layoutDenseGraph(entries, null, 1800, 1800)
    expect(layoutDenseGraph([...entries].reverse(), null, 1800, 1800)).toEqual(first)
  })
})

import { useLayoutEffect, useRef, useState } from 'react'
import type { TimelineLink } from '@/types'

interface Connector {
  id: string
  x: number
  y: number
  length: number
  angle: number
}

/** 连接器与事件共用滚动坐标。只展示所选事件的关系，避免覆盖整张图。 */
export function TimelineConnectors({
  links,
  selectedId,
}: {
  links: TimelineLink[]
  selectedId: string | null
}) {
  const overlay = useRef<HTMLDivElement>(null)
  const [connectors, setConnectors] = useState<Connector[]>([])
  useLayoutEffect(() => {
    const board = overlay.current?.parentElement
    if (!board) return
    const calculate = () => {
      const bounds = board.getBoundingClientRect()
      const nodes = new Map(
        Array.from(board.querySelectorAll<HTMLElement>('[data-timeline-event]')).map((node) => [
          node.dataset.timelineEvent,
          node,
        ]),
      )
      const point = (node: HTMLElement) => {
        const rect = node.getBoundingClientRect()
        return {
          x: rect.left + rect.width / 2 - bounds.left,
          y: rect.top + rect.height / 2 - bounds.top,
          width: rect.width,
          height: rect.height,
        }
      }
      setConnectors(
        links.flatMap((link) => {
          if (link.sourceId !== selectedId && link.targetId !== selectedId) return []
          const source = nodes.get(link.sourceId)
          const target = nodes.get(link.targetId)
          if (!source || !target) return []
          const a = point(source),
            b = point(target)
          const dx = b.x - a.x,
            dy = b.y - a.y
          const distance = Math.hypot(dx, dy)
          if (!distance) return []
          const unitX = dx / distance,
            unitY = dy / distance
          const radius = (node: typeof a) =>
            Math.min(node.width / (2 * Math.abs(unitX)), node.height / (2 * Math.abs(unitY)))
          const start = radius(a)
          const length = distance - start - radius(b)
          if (length <= 0) return []
          return [
            {
              id: link.id,
              x: a.x + unitX * start,
              y: a.y + unitY * start,
              length,
              angle: Math.atan2(dy, dx),
            },
          ]
        }),
      )
    }
    calculate()
    const observer = new ResizeObserver(calculate)
    observer.observe(board)
    return () => observer.disconnect()
  }, [links, selectedId])
  return (
    <div ref={overlay} className="timeline-connectors" aria-hidden="true">
      {connectors.map((line) => (
        <span
          key={line.id}
          style={{ left: line.x, top: line.y, width: line.length, transform: `rotate(${line.angle}rad)` }}
        />
      ))}
    </div>
  )
}

import { TimelineConnectors } from './TimelineConnectors'
import { t } from '@/lib/i18n'
import type { Entry, TimelineEvent, TimelineLink } from '@/types'

const TICK_COUNT = 5
const MARKER_GAP = 3

/** 横坐标只取排序值，靠得过近的标记改用下一行，保留真实间距。 */
export function TimelineScale({
  events,
  links,
  entries,
  selectedId,
  onSelect,
}: {
  events: TimelineEvent[]
  links: TimelineLink[]
  entries: Entry[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const sorted = [...events]
    .filter((event) => Number.isFinite(event.sortValue))
    .sort((a, b) => a.sortValue - b.sortValue)
  if (!sorted.length) return null
  const min = sorted[0].sortValue
  const max = sorted[sorted.length - 1].sortValue
  const span = max - min
  const position = (value: number) => (span ? 100 * ((value - min) / span) : 50)
  const index = new Map(entries.map((entry) => [entry.id, entry]))
  const tracks = new Map<string, { label: string; events: TimelineEvent[] }>()
  for (const event of sorted) {
    const entry = index.get(event.entryId)
    const character = entry?.type === 'character' ? entry : undefined
    const id = character?.id ?? ''
    const track = tracks.get(id) ?? { label: character?.title ?? t('世界事件'), events: [] }
    track.events.push(event)
    tracks.set(id, track)
  }
  const ticks = span ? Array.from({ length: TICK_COUNT + 1 }, (_, i) => min + span * (i / TICK_COUNT)) : [min]
  return (
    <div className="timeline-horizontal timeline-scale" aria-label={t('比例时间轴')}>
      <div className="timeline-scale-board">
        <div className="timeline-scale-row timeline-scale-header">
          <strong>{t('排序值')}</strong>
          <div className="timeline-scale-axis">
            {ticks.map((value, i) => {
              const left = span ? (i * 100) / TICK_COUNT : 50
              return (
                <span key={i} style={{ left: `${left}%` }}>
                  {Number(value.toPrecision(12)).toLocaleString(undefined, { maximumSignificantDigits: 12 })}
                </span>
              )
            })}
          </div>
        </div>
        {[...tracks]
          .sort(([a], [b]) => Number(Boolean(a)) - Number(Boolean(b)))
          .map(([id, track]) => {
            const levelEnds: number[] = []
            const markers = track.events.map((event) => {
              const left = position(event.sortValue)
              const available = levelEnds.findIndex((end) => left - end >= MARKER_GAP)
              const level = available < 0 ? levelEnds.length : available
              levelEnds[level] = left
              return { event, left, level }
            })
            return (
              <div key={id} className="timeline-scale-row">
                <strong>{track.label}</strong>
                <div
                  className="timeline-scale-markers"
                  style={{ height: Math.max(52, levelEnds.length * 28 + 14) }}
                >
                  {ticks.map((_, i) => (
                    <span
                      aria-hidden="true"
                      className="timeline-scale-guide"
                      key={i}
                      style={{ left: `${span ? (i * 100) / TICK_COUNT : 50}%` }}
                    />
                  ))}
                  {markers.map(({ event, left, level }) => (
                    <button
                      key={event.id}
                      type="button"
                      style={{ left: `${left}%`, top: 8 + level * 28 }}
                      title={event.title + ' · ' + (event.pointLabel || event.sortValue)}
                      data-timeline-event={event.id}
                      aria-label={event.title}
                      aria-pressed={selectedId === event.id}
                      onClick={() => onSelect(event.id)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        <TimelineConnectors links={links} selectedId={selectedId} />
      </div>
    </div>
  )
}

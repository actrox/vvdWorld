import { TimelineConnectors } from './TimelineConnectors'
import { t } from '@/lib/i18n'
import { getEntryPlaceholderSource, resolveAssetSource } from '@/lib/assetSources'
import type { Asset, Entry, TimelineEvent, TimelineLink } from '@/types'

export function TimelineTracks({
  events,
  links,
  entries,
  assets,
  selectedId,
  onSelect,
}: {
  events: TimelineEvent[]
  links: TimelineLink[]
  entries: Entry[]
  assets: Asset[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const entryIndex = new Map(entries.map((entry) => [entry.id, entry]))
  const assetIndex = new Map(assets.map((asset) => [asset.id, asset]))
  const ordered = [...events].sort((a, b) => a.sortValue - b.sortValue)
  // 同一排序值共享一列。同轨道同一时间的多条事件在列内上下排列。
  const points = new Map<number, TimelineEvent>()
  const lanes = new Map<string, { title: string; cells: Map<number, TimelineEvent[]> }>()
  for (const event of ordered) {
    const point = points.get(event.sortValue)
    if (!point || (!point.pointLabel && event.pointLabel)) points.set(event.sortValue, event)
    const entry = entryIndex.get(event.entryId)
    const character = entry?.type === 'character' ? entry : undefined
    const key = character?.id ?? ''
    const lane = lanes.get(key) ?? {
      title: character?.title ?? t('世界事件'),
      cells: new Map<number, TimelineEvent[]>(),
    }
    const cell = lane.cells.get(event.sortValue) ?? []
    cell.push(event)
    lane.cells.set(event.sortValue, cell)
    lanes.set(key, lane)
  }
  const pointColumns = new Map([...points.keys()].map((value, index) => [value, index + 2]))
  return (
    <div className="timeline-horizontal" aria-label={t('时间轴')}>
      <div className="timeline-board" style={{ '--timeline-columns': points.size } as React.CSSProperties}>
        <div className="timeline-axis">
          <span className="timeline-lane-label">{t('时间轴')}</span>
          {[...points.values()].map((event) => (
            <span key={event.sortValue}>{event.pointLabel || event.sortValue}</span>
          ))}
        </div>
        {[...lanes.entries()]
          .sort(([a], [b]) => Number(Boolean(a)) - Number(Boolean(b)))
          .map(([id, lane]) => (
            <section key={id} className="timeline-lane">
              <h3 className="timeline-lane-label">{lane.title}</h3>
              {[...lane.cells].map(([time, cell]) => (
                <div className="timeline-lane-cell" key={time} style={{ gridColumn: pointColumns.get(time) }}>
                  {cell.map((event) => {
                    const entry = entryIndex.get(event.entryId)
                    const cover =
                      entry &&
                      resolveAssetSource(
                        assetIndex.get(entry.coverAssetId ?? ''),
                        getEntryPlaceholderSource(entry.type),
                      )
                    return (
                      <button
                        key={event.id}
                        data-timeline-event={event.id}
                        className="timeline-lane-event"
                        aria-pressed={selectedId === event.id}
                        onClick={() => onSelect(event.id)}
                      >
                        {cover && <img src={cover} alt="" loading="lazy" />}
                        <strong>{event.title}</strong>
                        <small>{event.pointLabel || event.sortValue}</small>
                        {event.description && <span>{event.description}</span>}
                      </button>
                    )
                  })}
                </div>
              ))}
            </section>
          ))}
        <TimelineConnectors links={links} selectedId={selectedId} />
      </div>
    </div>
  )
}

import { useState } from 'react'
import { message, t } from '@/lib/i18n'
import type { TimelineEvent, TimelineLink } from '@/types'

export function TimelineLinkPanel({
  event,
  events,
  links,
  onSelect,
  onSave,
  onRemove,
}: {
  event: TimelineEvent
  events: TimelineEvent[]
  links: TimelineLink[]
  onSelect: (id: string) => void
  onSave: (targetId: string, label: string) => Promise<void>
  onRemove: (id: string) => Promise<void>
}) {
  const [targetId, setTargetId] = useState('')
  const [label, setLabel] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const eventIndex = new Map(events.map((item) => [item.id, item]))
  const related = links.filter((link) => link.sourceId === event.id || link.targetId === event.id)
  const run = async (task: () => Promise<void>) => {
    setError('')
    setSaving(true)
    try {
      await task()
    } catch (err) {
      setError(err instanceof Error ? message(err.message) : t('操作失败'))
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="timeline-link-panel">
      <h4>{t('事件关系')}</h4>
      {related.map((link) => {
        const outgoing = link.sourceId === event.id
        const id = outgoing ? link.targetId : link.sourceId
        const other = eventIndex.get(id)
        if (!other) return null
        return (
          <div key={link.id} className="timeline-link-item">
            <button type="button" onClick={() => onSelect(id)}>
              {outgoing ? '→ ' : '← '}
              {other.title}
              <small>{link.label}</small>
            </button>
            <button
              type="button"
              disabled={saving}
              className="timeline-link-remove"
              aria-label={t('移除事件连线')}
              onClick={() => void run(() => onRemove(link.id))}
            >
              ×
            </button>
          </div>
        )
      })}
      <details>
        <summary>{t('添加事件连线')}</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await onSave(targetId, label)
              setTargetId('')
              setLabel('')
            })
          }}
        >
          <label>
            {t('目标事件')}
            <select aria-label={t('目标事件')} value={targetId} onChange={(e) => setTargetId(e.target.value)}>
              <option value="">{t('请选择...')}</option>
              {events
                .filter((item) => item.id !== event.id)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} · {item.pointLabel || item.sortValue}
                  </option>
                ))}
            </select>
          </label>
          <label>
            {t('事件关系说明')}
            <input maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} />
          </label>
          <button type="submit" disabled={!targetId || !label.trim() || saving}>
            {t('保存事件连线')}
          </button>
        </form>
      </details>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

import { ChevronRight, Pencil } from 'lucide-react'
import { t } from '@/lib/i18n'
import { contentToSafeHtml } from '@/lib/markdown'
import { ENTRY_STATUS_LABELS, ENTRY_TYPE_LABELS, RELATION_TYPE_LABELS, type Entry } from '@/types'
import './world-entry-reader.css'

interface RelatedEntry {
  id: string
  entry: Entry
  cover?: string
  type: string
}

export function WorldEntryReader({
  entry,
  cover,
  tags,
  facts,
  related,
  onEdit,
  onSelect,
}: {
  entry: Entry
  cover: string
  tags: string[]
  facts: { label: string; value: string }[]
  related: RelatedEntry[]
  onEdit: () => void
  onSelect: (id: string) => void
}) {
  return (
    <article className="world-reader">
      {cover && <img className="world-reader-cover" src={cover} alt="" />}
      <header className="world-reader-heading">
        <div>
          <h1>{entry.title}</h1>
          <div className="world-reader-tags">
            {[ENTRY_TYPE_LABELS[entry.type], ENTRY_STATUS_LABELS[entry.status], ...tags].map((tag, index) => (
              <span key={index}>{tag}</span>
            ))}
          </div>
        </div>
        <button type="button" onClick={onEdit}>
          <Pencil size={16} />
          {t('编辑条目')}
        </button>
      </header>
      <div className="world-reader-layout">
        <div className="world-reader-text">
          {entry.summary && (
            <section>
              <h2>{t('摘要')}</h2>
              <p>{entry.summary}</p>
            </section>
          )}
          <section>
            <h2>{t('内容')}</h2>
            {entry.content.trim() ? (
              <div
                className="world-reader-prose"
                dangerouslySetInnerHTML={{ __html: contentToSafeHtml(entry.content) }}
              />
            ) : (
              <p>{t('暂无正文')}</p>
            )}
          </section>
        </div>
        <aside className="world-reader-context">
          {!!facts.length && (
            <dl>
              {facts.map(({ label, value }, index) => (
                <div key={index}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {[true, false].map((characters) => {
            const items = related.filter((item) => (item.entry.type === 'character') === characters)
            if (characters && !items.length) return null
            return (
              <section key={String(characters)}>
                <h2>{characters ? t('关联角色') : t('关联条目')}</h2>
                {items.map((item) => (
                  <button key={item.id} onClick={() => onSelect(item.entry.id)}>
                    {item.cover && <img src={item.cover} alt="" loading="lazy" />}
                    <span>
                      <strong>{item.entry.title}</strong>
                      <small>{RELATION_TYPE_LABELS[item.type] || item.type}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!items.length && <p>{t('暂无关联条目')}</p>}
              </section>
            )
          })}
        </aside>
      </div>
    </article>
  )
}

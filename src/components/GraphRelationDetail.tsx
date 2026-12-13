import { t } from '@/lib/i18n'
import { getEntryPlaceholderSource, resolveAssetSource } from '@/lib/assetSources'
import { RELATION_TYPE_LABELS, type Asset, type Entry, type Relation } from '@/types'
import { ArrowRight, ArrowLeftRight } from 'lucide-react'

export function GraphRelationDetail({
  relation,
  entries,
  assets,
  onFocus,
}: {
  relation: Relation
  entries: Entry[]
  assets: Asset[]
  onFocus: (id: string) => void
}) {
  const endpoints = [relation.sourceEntryId, relation.targetEntryId].map((id) =>
    entries.find((entry) => entry.id === id),
  )
  const Arrow = relation.direction === 'bidirectional' ? ArrowLeftRight : ArrowRight
  return (
    <section className="graph-relation-detail">
      <h3>{t('关系详情')}</h3>
      <div className="graph-relation-endpoints">
        {endpoints.map((entry, index) => (
          <div key={index}>
            {index === 1 && <Arrow size={17} aria-hidden="true" />}
            {entry && (
              <button onClick={() => onFocus(entry.id)}>
                <img
                  src={resolveAssetSource(
                    assets.find((asset) => asset.id === entry.coverAssetId),
                    getEntryPlaceholderSource(entry.type),
                  )}
                  alt=""
                />
                <strong>{entry.title}</strong>
              </button>
            )}
          </div>
        ))}
      </div>
      <span>{RELATION_TYPE_LABELS[relation.type] || relation.type}</span>
      {relation.note.trim() && <p>{relation.note}</p>}
    </section>
  )
}

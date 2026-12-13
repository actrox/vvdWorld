import { TrpgScenePublication } from './TrpgScenePublication'
import { resolveAssetSource } from '@/lib/assetSources'
import type { Asset } from '@/types'
import { useState } from 'react'
import { t } from '@/lib/i18n'

/** 只把已有草稿按段落展示为场景卡；选中状态不改动主持人的正文。 */
export function TrpgSceneCards({
  projectId,
  assets,
  covers,
  disabled,
  onCoverChange,
  scenes,
  clues,
  onCluesChange,
}: {
  projectId: string
  assets: Asset[]
  covers?: Record<string, string>
  disabled: boolean
  onCoverChange: (key: string, assetId: string) => void
  scenes: string
  clues: string
  onCluesChange: (value: string) => void
}) {
  const [selected, setSelected] = useState(0)
  const titleOccurrences = new Map<string, number>()
  const cards = scenes.split(/\n\s*\n/).flatMap((block) => {
    if (!block.trim()) return []
    const [title, ...lines] = block.trim().split(/\r?\n/)
    const count = titleOccurrences.get(title) ?? 0
    titleOccurrences.set(title, count + 1)
    // 同名段落以出现顺序区分，修改段落正文不影响已选封面。
    const key = JSON.stringify([title, count])
    const asset = assets.find((asset) => asset.id === covers?.[key])
    return [{ key, title, body: lines.join('\n'), asset, image: resolveAssetSource(asset) }]
  })
  const selectedIndex = Math.min(selected, cards.length - 1)
  const current = cards[selectedIndex]
  const lines = clues.split('\n')
  const clueRows = lines
    .map((line, index) => ({
      index,
      checked: /^\s*[-*]?\s*\[x\]/i.test(line),
      text: line.replace(/^\s*[-*]?\s*\[[ x]\]\s*/i, '').trim(),
    }))
    .filter((row) => row.text)
  const toggleClue = (index: number, checked: boolean) => {
    const text = lines[index].replace(/^\s*[-*]?\s*\[[ x]\]\s*/i, '').trim()
    const updated = [...lines]
    updated[index] = `${checked ? '[x]' : '[ ]'} ${text}`
    onCluesChange(updated.join('\n'))
  }
  return (
    <div className="trpg-reference-grid">
      {current && (
        <article className="trpg-current-scene">
          {current.image && <img src={current.image} alt="" className="trpg-scene-cover" />}
          <h3>{current.title}</h3>
          {current.body && <p>{current.body}</p>}
          <label className="trpg-scene-cover-picker">
            {t('场景封面')}
            <select
              aria-label={t('场景封面')}
              value={current.asset?.id ?? ''}
              disabled={disabled}
              onChange={(event) => onCoverChange(current.key, event.target.value)}
            >
              <option value="">{t('默认封面')}</option>
              {assets.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.filename}
                </option>
              ))}
            </select>
          </label>
          <TrpgScenePublication
            key={current.key}
            projectId={projectId}
            disabled={disabled}
            cover={current.image}
          />
        </article>
      )}
      <section className="trpg-reference-card">
        <h3>{t('场景列表')}</h3>
        {cards.length ? (
          <div className="trpg-scene-cards">
            {cards.map((card, index) => (
              <button
                key={card.key}
                aria-pressed={selectedIndex === index}
                onClick={() => setSelected(index)}
              >
                {card.image && <img src={card.image} alt="" loading="lazy" />}
                <span>
                  <strong>{card.title}</strong>
                  <small>{card.body.slice(0, 120)}</small>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="studio-muted">{t('填写场景与分支后显示场景卡片')}</p>
        )}
      </section>
      <section className="trpg-reference-card">
        <h3>{t('线索与遭遇')}</h3>
        {clueRows.length ? (
          clueRows.map((row) => (
            <label key={row.index} className="trpg-clue-row">
              <input
                type="checkbox"
                checked={row.checked}
                onChange={(e) => toggleClue(row.index, e.target.checked)}
              />
              <span>{row.text}</span>
            </label>
          ))
        ) : (
          <p className="studio-muted">{t('填写线索后显示清单')}</p>
        )}
      </section>
    </div>
  )
}

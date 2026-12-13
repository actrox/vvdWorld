import { previewCardSync, projectCard, type CardSource } from '@/modules/characters/domain/profile'
import { useState } from 'react'
import { t } from '@/lib/i18n'
import { generateId } from '@/lib/utils'
import type { StudioDocument, Draft, BookEntry } from './model'
import { importCard, importBook, characterCard, activatedBook } from './tavern'

export function TavernWorkshop({
  doc,
  change,
  disabled,
  onError,
}: {
  doc: StudioDocument
  change: (fn: (doc: StudioDocument) => StudioDocument) => void
  disabled: boolean
  onError: (error: string) => void
}) {
  const [pending, setPending] = useState<{ draft?: Draft; book: BookEntry[]; source?: CardSource } | null>(
    null,
  )
  const [scan, setScan] = useState('')
  const [selected, setSelected] = useState('')
  const field = (key: string, value: string) =>
    change((d) => ({ ...d, drafts: { ...d.drafts, tavern: { ...d.drafts.tavern, [key]: value } } }))
  const read = async (file: File | undefined, kind: 'card' | 'book') => {
    if (!file) return
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error(t('导入文件不能超过 4 MB'))
      const data = JSON.parse(await file.text())
      setPending(kind === 'card' ? importCard(data) : { book: importBook(data) })
      onError('')
    } catch (e) {
      onError(e instanceof Error ? e.message : t('导入失败'))
    }
  }
  const profile = doc.cardSource ? doc.characters?.[doc.cardSource.characterId] : undefined
  const changes =
    profile && doc.cardSource ? previewCardSync(doc.cardSource, doc.drafts.tavern, profile.fields) : []
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  return (
    <section id="workshop-library" className="studio-card">
      <h2>{t('角色卡工坊')}</h2>
      <fieldset disabled={disabled}>
        <label>
          {t('从 OC 档案载入')}
          <select
            aria-label="从 OC 档案载入"
            value={doc.cardSource?.characterId || ''}
            onChange={(event) => {
              const profile = doc.characters?.[event.target.value]
              if (!profile) return
              const base = projectCard(profile.fields)
              change((d) => ({
                ...d,
                drafts: { ...d.drafts, tavern: { ...d.drafts.tavern, ...base } },
                cardSource: { characterId: profile.id, revision: profile.revision, base },
              }))
              setChoices({})
            }}
          >
            <option value="">{t('选择角色档案')}</option>
            {Object.values(doc.characters || {}).map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.fields.name}
              </option>
            ))}
          </select>
        </label>
        <details>
          <summary>{t('角色卡扩展字段')}</summary>
          <div className="studio-fields">
            {[
              ['creator', t('创作者')],
              ['character_version', t('角色卡版本')],
              ['tags', t('标签（逗号分隔）')],
              ['alternate_greetings', t('备用开场白（用独立一行 --- 分隔）')],
              ['system_prompt', t('角色提示词')],
              ['post_history_instructions', t('对话后置提示词')],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <textarea value={doc.drafts.tavern[key] || ''} onChange={(e) => field(key, e.target.value)} />
              </label>
            ))}
          </div>
        </details>
        {doc.cardSource && (
          <section>
            <h3>{t('角色来源同步')}</h3>
            <p>
              {t('来源修订')}
              {doc.cardSource.revision}
              {t('/ 当前修订')}
              {profile?.revision ?? '角色已删除'}
            </p>
            {changes.map((item) => (
              <label key={item.key}>
                <input
                  type="checkbox"
                  checked={choices[item.key] ?? !item.conflict}
                  onChange={(event) => setChoices({ ...choices, [item.key]: event.target.checked })}
                />
                {item.key}
                {item.conflict ? '（冲突，默认保留卡片）' : ''}
                <pre>
                  {t('原始：')}
                  {item.before}
                  {'\n'}
                  {t('卡片：')}
                  {item.current}
                  {'\n'}
                  {t('角色：')}
                  {item.incoming}
                </pre>
              </label>
            ))}
            <button
              disabled={!profile || profile.revision === doc.cardSource.revision}
              onClick={() => {
                if (!profile || !doc.cardSource) return
                const updates = Object.fromEntries(
                  changes
                    .filter((item) => choices[item.key] ?? !item.conflict)
                    .map((item) => [item.key, item.incoming]),
                )
                change((d) => ({
                  ...d,
                  drafts: { ...d.drafts, tavern: { ...d.drafts.tavern, ...updates } },
                  cardSource: {
                    characterId: profile.id,
                    revision: profile.revision,
                    base: projectCard(profile.fields),
                  },
                }))
                setChoices({})
              }}
            >
              {t('确认同步选择的字段')}
            </button>
          </section>
        )}
        <h3>{t('导入与预览')}</h3>
        <p className="studio-muted">
          {t(
            '支持 V2 / 旧版角色卡 JSON 和世界书 JSON。高级世界书规则会保留用于导出，本机触发预览使用常驻与普通关键词。',
          )}
        </p>
        <label>
          {t('导入角色卡 JSON')}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void read(e.target.files?.[0], 'card')
              e.target.value = ''
            }}
          />
        </label>
        <label>
          {t('导入世界书 JSON')}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void read(e.target.files?.[0], 'book')
              e.target.value = ''
            }}
          />
        </label>
        {pending && (
          <div className="studio-book">
            <h3>{pending.draft?.name || t('世界书导入预览')}</h3>
            <pre>{pending.draft?.description}</pre>
            <p>{t('包含 {0} 条世界书条目', { 0: pending.book.length })}</p>
            <ul>
              {pending.book.map((b) => (
                <li key={b.id}>{b.title || b.keys || t('未命名条目')}</li>
              ))}
            </ul>
            <p>
              {pending.draft
                ? t('确认后替换当前角色卡草稿与世界书，请先收藏需要保留的草稿。')
                : t('确认后追加世界书条目。')}
            </p>
            <button
              onClick={() => {
                change((d) => ({
                  ...d,
                  drafts: pending.draft ? { ...d.drafts, tavern: pending.draft } : d.drafts,
                  cardSource: pending.draft ? pending.source : d.cardSource,
                  book: pending.draft ? pending.book : [...d.book, ...pending.book],
                }))
                setChoices({})
                setPending(null)
                setSelected('')
              }}
            >
              {t('确认导入')}
            </button>
            <button onClick={() => setPending(null)}>{t('取消')}</button>
          </div>
        )}
        <h3>{t('本项目角色卡收藏')}</h3>
        <p className="studio-muted">
          {t('收藏包含角色卡及其世界书。载入前会预览；联机时可分别选择 AI 角色。')}
        </p>
        <button
          disabled={(doc.cards?.length || 0) >= 100}
          onClick={() => {
            try {
              characterCard(doc.drafts.tavern, doc.book)
              change((d) => ({
                ...d,
                cards: [
                  ...(d.cards || []),
                  {
                    id: generateId('card'),
                    source: d.cardSource,
                    draft: structuredClone(d.drafts.tavern),
                    book: structuredClone(d.book),
                  },
                ],
              }))
              onError('')
            } catch (e) {
              onError(e instanceof Error ? e.message : t('保存失败，请重试'))
            }
          }}
        >
          {t('收藏当前角色卡')}
        </button>
        <select
          aria-label={t('选择收藏角色卡')}
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          <option value="">{t('选择收藏角色卡')}</option>
          {(doc.cards || []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.draft.name}
            </option>
          ))}
        </select>
        <button
          disabled={!selected}
          onClick={() => {
            const card = doc.cards?.find((c) => c.id === selected)
            if (card) setPending(structuredClone(card))
          }}
        >
          {t('预览并载入收藏')}
        </button>
        <button
          disabled={!selected}
          onClick={() => {
            try {
              characterCard(doc.drafts.tavern, doc.book)
              change((d) => ({
                ...d,
                cards: d.cards?.map((c) =>
                  c.id === selected
                    ? {
                        ...c,
                        source: d.cardSource,
                        draft: structuredClone(d.drafts.tavern),
                        book: structuredClone(d.book),
                      }
                    : c,
                ),
              }))
              onError('')
            } catch (e) {
              onError(e instanceof Error ? e.message : t('保存失败，请重试'))
            }
          }}
        >
          {t('更新所选收藏')}
        </button>
        <h3>{t('世界书触发测试')}</h3>
        <textarea
          aria-label={t('测试对话')}
          value={scan}
          onChange={(e) => setScan(e.target.value)}
          placeholder={t('输入对话，检查会发送哪些设定')}
        />
        <ul>
          {activatedBook(doc.book, scan).map((b) => (
            <li key={b.id}>
              <strong>{b.title || b.keys}</strong>
              <pre>{b.content}</pre>
            </li>
          ))}
        </ul>
        {!activatedBook(doc.book, scan).length && <p>{t('没有触发条目')}</p>}
      </fieldset>
    </section>
  )
}

import { CharacterDossier } from './CharacterDossier'
import { BookOpen, Plus, ArrowLeft, Search, LayoutGrid, List } from 'lucide-react'
import { t, message, useLanguage } from '@/lib/i18n'
import { useEffect, useRef, useState } from 'react'
import type { CharacterWorkspacePort } from '../application/workspace'
import { PROFILE_FIELDS, emptyProfile, type CharacterProfile, type ProfileFields } from '../domain/profile'
/** 项目级组件通过 key 隔离草稿；保存失败时不清空用户输入。 */
export function CharacterWorkspace({
  port,
  onBusyChange,
  onSettings,
}: {
  port: CharacterWorkspacePort
  onBusyChange: (busy: boolean) => void
  onSettings: () => void
}) {
  useLanguage()
  const entries = port.list()
  const [query, setQuery] = useState('')
  // 世界观里的角色尚未保存正式档案时，仍可先阅读并补充基础资料。
  const readProfile = (id: string): CharacterProfile | null => {
    const profile = port.read(id)
    const entry = entries.find((item) => item.id === id)
    return (
      profile ||
      (entry
        ? {
            id,
            revision: 0,
            fields: { ...emptyProfile(), name: entry.title, concept: entry.summary },
            history: [],
            savedAt: '',
          }
        : null)
    )
  }
  const [initial] = useState(() => readProfile(port.initialId() || ''))
  const [libraryOpen, setLibraryOpen] = useState(!initial && entries.length > 0)
  const [previewId, setPreviewId] = useState(entries[0]?.id || '')
  const [galleryList, setGalleryList] = useState(false)
  const [reading, setReading] = useState(!!initial)
  const [selected, setSelected] = useState<CharacterProfile | null>(initial)
  const [fields, setFields] = useState(() => initial?.fields || emptyProfile())
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const lock = useRef(false)
  const [seed, setSeed] = useState(() => port.seed())
  const [candidate, setCandidate] = useState<{ fields: ProfileFields; base: string } | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      port.cancel()
    }
  }, [port])
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    onBusyChange(true)
    setNotice('')
    try {
      await action()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    } finally {
      lock.current = false
      setBusy(false)
      onBusyChange(false)
    }
  }
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  const fieldsRef = useRef(fields)
  fieldsRef.current = fields
  const pendingSave = useRef<Promise<void> | null>(null)
  const save = (): Promise<void> => {
    if (pendingSave.current) return pendingSave.current
    const snapshot = structuredClone(fieldsRef.current)
    const current = selectedRef.current
    const operation = (async () => {
      const profile = await port.save(current?.id || null, current?.revision || 0, snapshot)
      // 即使磁盘失败也保留已提交 ID；重试只保存同一个角色。
      selectedRef.current = profile
      setSelected(profile)
      await port.persist()
      if (JSON.stringify(fieldsRef.current) === JSON.stringify(snapshot)) {
        dirtyRef.current = false
        setDirty(false)
      }
      setNotice('已保存')
    })()
    pendingSave.current = operation.finally(() => {
      pendingSave.current = null
    })
    return pendingSave.current
  }
  const saveRef = useRef(save)
  saveRef.current = save
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty
  useEffect(
    () =>
      port.registerFlush(async () => {
        if (pendingSave.current) await pendingSave.current
        if (dirtyRef.current) await saveRef.current()
      }),
    [],
  )
  const autoSaveRef = useRef(() => run(save))
  autoSaveRef.current = () => run(save)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (dirtyRef.current && !lock.current) void autoSaveRef.current()
    }, 10000)
    return () => window.clearInterval(timer)
  }, [])
  const visibleEntries = entries.filter((entry) =>
    entry.title.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const previewEntry = visibleEntries.find((entry) => entry.id === previewId) || visibleEntries[0]
  const previewProfile = previewEntry ? readProfile(previewEntry.id) : null
  const openProfile = (id: string) => {
    const profile = readProfile(id)
    setSelected(profile)
    setFields(profile?.fields || emptyProfile())
    setCandidate(null)
    setReading(true)
    setLibraryOpen(false)
  }
  return (
    <main
      className="studio-shell character-shell"
      data-character-view={libraryOpen ? 'gallery' : reading ? 'read' : 'edit'}
    >
      <header className="character-page-header">
        <div className="character-breadcrumb">
          <BookOpen size={18} />
          <span>{t('我的角色')}</span>
          {!libraryOpen && (
            <>
              <span>/</span>
              <strong>{selected?.fields.name || t('新建角色')}</strong>
            </>
          )}
        </div>
        <div className="character-hero">
          <div>
            <span className="notebook-eyebrow">CHARACTER COLLECTION</span>
            <h1>{libraryOpen ? t('我的角色') : selected?.fields.name || t('新建角色')}</h1>
            <p>
              {libraryOpen
                ? t('每个角色，都有自己的故事。')
                : selected?.fields.concept || t('从一个角色出发，慢慢建立自己的世界。')}
            </p>
          </div>
          <div className="character-page-actions">
            {!libraryOpen && entries.length > 0 && (
              <button disabled={busy || dirty} onClick={() => setLibraryOpen(true)}>
                <ArrowLeft size={16} />
                {t('返回画廊')}
              </button>
            )}
            <button
              className="studio-primary"
              disabled={busy || dirty}
              onClick={() => {
                setSelected(null)
                setFields(emptyProfile())
                setReading(false)
                setCandidate(null)
                setLibraryOpen(false)
              }}
            >
              <Plus size={16} />
              {t('新建角色')}
            </button>
          </div>
        </div>
      </header>
      <section className="character-library" hidden={!libraryOpen}>
        <div className="section-title">
          <div>
            <span className="notebook-eyebrow">CHARACTER COLLECTION</span>
            <h2>
              {entries.length} {t('个角色')}
            </h2>
          </div>
          <label className="gallery-search">
            <Search size={18} />
            <input
              aria-label={t('搜索角色')}
              placeholder={t('搜索角色')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="gallery-view-controls">
            <button
              aria-label={t('网格视图')}
              aria-pressed={!galleryList}
              onClick={() => setGalleryList(false)}
            >
              <LayoutGrid size={18} />
            </button>
            <button
              aria-label={t('列表视图')}
              aria-pressed={galleryList}
              onClick={() => setGalleryList(true)}
            >
              <List size={18} />
            </button>
          </div>
        </div>
        <div className="gallery-layout">
          <div className={`character-gallery ${galleryList ? 'gallery-list' : ''}`}>
            {visibleEntries.map((entry) => (
              <button
                disabled={dirty || busy}
                aria-pressed={selected?.id === entry.id}
                key={entry.id}
                onMouseEnter={() => setPreviewId(entry.id)}
                onFocus={() => setPreviewId(entry.id)}
                onClick={() => openProfile(entry.id)}
              >
                <img src={entry.cover} alt="" />
                <div>
                  <strong>{entry.title}</strong>
                  <p>{entry.summary || t('等待补充角色故事')}</p>
                </div>
              </button>
            ))}
          </div>
          {previewEntry && (
            <aside className="gallery-preview">
              <img src={previewEntry.cover} alt="" />
              <h2>{previewEntry.title}</h2>
              <p>{previewEntry.summary || t('等待补充角色故事')}</p>
              <h3>{t('档案完成度')}</h3>
              <meter
                aria-label={t('档案完成度')}
                min={0}
                max={Object.keys(PROFILE_FIELDS).length - 1}
                value={
                  Object.keys(PROFILE_FIELDS).filter(
                    (key) => key !== 'name' && previewProfile?.fields[key as keyof ProfileFields]?.trim(),
                  ).length
                }
              />
              <ul>
                {Object.entries(PROFILE_FIELDS)
                  .filter(([key]) => key !== 'name')
                  .map(([key, label]) => (
                    <li key={key}>
                      <span>{t(label)}</span>
                      <span>{previewProfile?.fields[key as keyof ProfileFields]?.trim() ? '✓' : '—'}</span>
                    </li>
                  ))}
              </ul>
              <button className="studio-primary" onClick={() => openProfile(previewEntry.id)}>
                <BookOpen size={17} />
                {t('打开档案')}
              </button>
            </aside>
          )}
        </div>
        {entries.length > 0 && !visibleEntries.length && (
          <p className="notebook-empty">{t('没有匹配的角色')}</p>
        )}
        {!entries.length && <p className="notebook-empty">{t('还没有内容，先创建你的第一个角色。')}</p>}
      </section>
      {selected && !libraryOpen && (
        <div className="profile-view-switch">
          <button disabled={dirty} aria-pressed={reading} onClick={() => setReading(true)}>
            {t('角色档案')}
          </button>
          <button aria-pressed={!reading} onClick={() => setReading(false)}>
            {t('编辑档案')}
          </button>
        </div>
      )}
      {reading && selected && !libraryOpen && (
        <CharacterDossier
          profile={selected}
          cover={entries.find((entry) => entry.id === selected.id)?.cover}
          busy={busy}
          onCreateCard={() =>
            void run(async () => {
              await port.createCard(selected)
              setNotice('已生成关联角色卡，请在酒馆收藏中载入')
            })
          }
        />
      )}
      <section className="studio-card character-editor" hidden={reading || libraryOpen}>
        <h1>{t('OC 创作者')}</h1>
        <button disabled={busy} onClick={onSettings}>
          {t('AI 设置')}
        </button>
        <button disabled={!busy} onClick={() => port.cancel()}>
          {t('停止生成')}
        </button>
        <p>{t('在这里整理角色档案；正文、关系与素材可在世界观中继续编辑。')}</p>
        <fieldset disabled={busy}>
          <select
            aria-label={t('选择角色')}
            disabled={dirty}
            value={selected?.id || ''}
            onChange={(event) => {
              setCandidate(null)
              const id = event.target.value
              const profile = port.read(id)
              const entry = entries.find((item) => item.id === id)
              setSelected(
                profile ||
                  (entry
                    ? {
                        id,
                        revision: 0,
                        fields: { ...emptyProfile(), name: entry.title, concept: entry.summary },
                        history: [],
                        savedAt: '',
                      }
                    : null),
              )
              setFields(
                profile?.fields || {
                  ...emptyProfile(),
                  name: entry?.title || '',
                  concept: entry?.summary || '',
                },
              )
            }}
          >
            <option value="">{t('新角色')}</option>
            {entries.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.title}
              </option>
            ))}
          </select>
          <p>
            {dirty
              ? t('有未保存修改，请先保存或放弃修改再切换角色。')
              : t('修订') + ' ' + (selected?.revision || 0)}
          </p>
          <div className="studio-fields">
            {Object.entries(PROFILE_FIELDS).map(([key, label]) => (
              <label key={key}>
                {t(label)}
                <textarea
                  aria-label={t(label)}
                  value={fields[key as keyof typeof fields]}
                  onChange={(event) => {
                    setFields({ ...fields, [key]: event.target.value })
                    setDirty(true)
                  }}
                />
              </label>
            ))}
          </div>
          <button onClick={() => void run(save)}>{t('保存角色')}</button>
          <button
            disabled={!selected || dirty}
            onClick={() => {
              const current = selected && port.read(selected.id)
              if (current) {
                setSelected(current)
                setFields(current.fields)
              }
            }}
          >
            {t('重新载入')}
          </button>
          <label>
            {t('创作随机种子')}
            <input
              aria-label={t('创作随机种子')}
              maxLength={80}
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
            />
          </label>
          <button
            onClick={() =>
              void run(async () => {
                const base = JSON.stringify(fields),
                  draft = await port.generate(fields, seed)
                if (alive.current) setCandidate({ fields: draft, base })
              })
            }
          >
            {t('生成辅助草稿')}
          </button>
          {candidate && (
            <section>
              <h2>{t('AI 候选预览')}</h2>
              <pre>{JSON.stringify(candidate.fields, null, 2)}</pre>
              <button
                onClick={() => {
                  if (candidate.base !== JSON.stringify(fields)) {
                    setNotice('草稿已修改，请重新生成')
                    return
                  }
                  setFields(candidate.fields)
                  setDirty(true)
                  setCandidate(null)
                }}
              >
                {t('采纳到角色草稿')}
              </button>
              <button onClick={() => setCandidate(null)}>{t('拒绝候选')}</button>
            </section>
          )}
          <button
            onClick={() => {
              setFields(selected?.fields || emptyProfile())
              setDirty(false)
            }}
          >
            {t('放弃修改')}
          </button>
          <button
            disabled={dirty || !selected}
            onClick={() =>
              void run(async () => {
                if (!selected) return
                await port.createCard(selected)
                setNotice('已生成关联角色卡，请在酒馆收藏中载入')
              })
            }
          >
            {t('生成关联酒馆卡')}
          </button>
          <details>
            <summary>{t('历史修订')}</summary>
            {selected?.history.map((revision) => (
              <article key={revision.revision}>
                <h3>
                  {t('修订')}
                  {revision.revision} · {revision.savedAt}
                </h3>
                {Object.entries(PROFILE_FIELDS)
                  .filter(
                    ([key]) =>
                      revision.fields[key as keyof typeof fields] !== fields[key as keyof typeof fields],
                  )
                  .map(([key, label]) => (
                    <p key={key}>
                      {t(label)}：{revision.fields[key as keyof typeof fields]} →{' '}
                      {fields[key as keyof typeof fields]}
                    </p>
                  ))}
                <button
                  onClick={() => {
                    setFields({ ...revision.fields })
                    setDirty(true)
                  }}
                >
                  {t('载入为草稿')}
                </button>
              </article>
            ))}
          </details>
        </fieldset>
      </section>
      <p className="character-status" role="status">
        {message(notice)}
      </p>
    </main>
  )
}

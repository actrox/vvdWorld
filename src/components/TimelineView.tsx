import { TimelineLinkPanel } from './TimelineLinkPanel'
import { TimelineScale } from './TimelineScale'
import { TimelineTracks } from './TimelineTracks'
import { t } from '@/lib/i18n'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useStore } from '@/store'
import { TimelineEvent, EntryType, Era } from '@/types'
import { Clock, Plus, Calendar, Trash2, Layers } from 'lucide-react'

const DEFAULT_COLORS = [
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#d946ef',
  '#ec4899',
  '#f43f5e',
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#0ea5e9',
  '#3b82f6',
]

function getRandomColor(): string {
  return DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)]
}

function findEraForSortValue(eras: Era[], sortValue: number): Era | null {
  const sorted = [...eras].sort((a, b) => {
    const aRange = a.endSortValue - a.startSortValue
    const bRange = b.endSortValue - b.startSortValue
    return aRange - bRange
  })
  for (const era of sorted) {
    if (sortValue >= era.startSortValue && sortValue <= era.endSortValue) {
      return era
    }
  }
  return null
}

export function TimelineView({ onOpenEntry }: { onOpenEntry: (id: string) => void }) {
  const {
    database,
    currentProject,
    saveProject,
    entries,
    projectAssets,
    entryTimelineEvents,
    worldTimelineEvents,
    selectedEntryId,
    selectEntry,
    fetchTimelineEvents,
    fetchWorldTimelineEvents,
    createTimelineEvent,
    deleteTimelineEvent,
    eras,
    showCreateEraModal,
    toggleCreateEraModal,
    createEra,
    deleteEra,
    updateEra,
  } = useStore()

  const [mode, setMode] = useState<'entry' | 'world'>('world')
  const [layout, setLayout] = useState<'line' | 'scale' | 'list'>('line')
  const [focusedEventId, setFocusedEventId] = useState<string | null>(null)
  const [showAddEventModal, setShowAddEventModal] = useState(false)
  const [newEventPointLabel, setNewEventPointLabel] = useState('')
  const [newEventTitle, setNewEventTitle] = useState('')
  const [newEventSortValue, setNewEventSortValue] = useState(0)
  const [newEventDescription, setNewEventDescription] = useState('')
  const [newEventEntryId, setNewEventEntryId] = useState('')

  const [newEraParentId, setNewEraParentId] = useState<string | null>(null)
  const [newEraName, setNewEraName] = useState('')
  const [newEraShortName, setNewEraShortName] = useState('')
  const [newEraStart, setNewEraStart] = useState(0)
  const [newEraEnd, setNewEraEnd] = useState(100)
  const [newEraDesc, setNewEraDesc] = useState('')
  const [newEraColor, setNewEraColor] = useState('#6366f1')
  const [editingEraId, setEditingEraId] = useState<string | null>(null)

  const selectedEntry = useMemo(
    () => entries.find((entry) => entry.id === selectedEntryId) ?? null,
    [entries, selectedEntryId],
  )
  const selectedEntryTitleRef = useRef(t('条目时间轴'))

  if (selectedEntry) {
    selectedEntryTitleRef.current = selectedEntry.title
  }

  useEffect(() => {
    if (selectedEntryId) {
      void fetchTimelineEvents(selectedEntryId)
    }
    void fetchWorldTimelineEvents()
  }, [fetchTimelineEvents, fetchWorldTimelineEvents, selectedEntryId])

  const [linkRevision, setLinkRevision] = useState(0)
  const projectId = currentProject?.id
  const links = useMemo(
    () => (database && projectId ? database.getTimelineLinks(projectId) : []),
    [database, projectId, linkRevision, worldTimelineEvents],
  )
  const changeLinks = async (change: () => void) => {
    change()
    setLinkRevision((revision) => revision + 1)
    await saveProject()
    if (useStore.getState().saveStatus === 'error') throw new Error(t('保存失败，请重试'))
  }
  const events = mode === 'entry' ? entryTimelineEvents : worldTimelineEvents
  const focusedEvent = events.find((event) => event.id === focusedEventId)
  const focusedEntry = entries.find((entry) => entry.id === focusedEvent?.entryId)

  const getEntryTypeColor = (type: EntryType): string => {
    const colors: Record<EntryType, string> = {
      character: 'bg-blue-500',
      location: 'bg-green-500',
      faction: 'bg-purple-500',
      item: 'bg-yellow-500',
      event: 'bg-red-500',
      lore: 'bg-cyan-500',
      region: 'bg-orange-500',
      note: 'bg-gray-500',
    }
    return colors[type]
  }

  const getEventColor = (sortValue: number): string => {
    const era = findEraForSortValue(eras, sortValue)
    if (era) {
      return ''
    }
    if (sortValue < 100) return 'bg-blue-500'
    if (sortValue < 200) return 'bg-green-500'
    if (sortValue < 300) return 'bg-yellow-500'
    if (sortValue < 400) return 'bg-orange-500'
    return 'bg-red-500'
  }

  const getEventDotStyle = (sortValue: number): React.CSSProperties => {
    const era = findEraForSortValue(eras, sortValue)
    if (era) {
      return { backgroundColor: era.color }
    }
    return {}
  }

  const handleAddEvent = () => {
    if (!newEventTitle) return

    const targetEntryId = mode === 'entry' && selectedEntryId ? selectedEntryId : newEventEntryId
    if (!targetEntryId) {
      alert(t('请先创建至少一个条目'))
      return
    }

    createTimelineEvent(
      targetEntryId,
      newEventPointLabel,
      newEventTitle,
      newEventSortValue,
      newEventDescription,
    )
    setShowAddEventModal(false)
    setNewEventPointLabel('')
    setNewEventTitle('')
    setNewEventSortValue(0)
    setNewEventDescription('')
    setNewEventEntryId('')
  }

  const groupedEvents = useMemo(() => {
    return events.reduce(
      (acc, event) => {
        const entry = entries.find((e) => e.id === event.entryId)
        const era = findEraForSortValue(eras, event.sortValue)
        let groupKey = event.pointLabel || t('未分组')
        if (era) {
          groupKey = `${era.name} - ${groupKey}`
        }
        if (!acc[groupKey]) {
          acc[groupKey] = []
        }
        acc[groupKey].push({ ...event, entry, era })
        return acc
      },
      {} as Record<string, (TimelineEvent & { entry?: (typeof entries)[0]; era?: Era | null })[]>,
    )
  }, [events, entries, eras])

  const sortedGroups = useMemo(() => {
    return Object.entries(groupedEvents).sort((a, b) => {
      const aMin = Math.min(...a[1].map((e) => e.sortValue))
      const bMin = Math.min(...b[1].map((e) => e.sortValue))
      return aMin - bMin
    })
  }, [groupedEvents])

  const timelineRange = useMemo(() => {
    if (events.length === 0) return { min: 0, max: 100 }
    const allSorts = events.map((e) => e.sortValue)
    const eraSorts = eras.flatMap((e) => [e.startSortValue, e.endSortValue])
    const min = Math.min(...allSorts, ...eraSorts)
    const max = Math.max(...allSorts, ...eraSorts)
    const pad = (max - min) * 0.05 || 10
    return { min: min - pad, max: max + pad }
  }, [events, eras])

  const handleOpenCreateEra = () => {
    setEditingEraId(null)
    setNewEraParentId(null)
    setNewEraName('')
    setNewEraShortName('')
    setNewEraStart(0)
    setNewEraEnd(100)
    setNewEraDesc('')
    setNewEraColor(getRandomColor())
    toggleCreateEraModal()
  }

  const handleEditEra = (era: Era) => {
    setEditingEraId(era.id)
    setNewEraParentId(era.parentId)
    setNewEraName(era.name)
    setNewEraShortName(era.shortName)
    setNewEraStart(era.startSortValue)
    setNewEraEnd(era.endSortValue)
    setNewEraDesc(era.description)
    setNewEraColor(era.color)
    toggleCreateEraModal()
  }

  const handleSaveEra = () => {
    if (!newEraName) return
    if (editingEraId) {
      updateEra(editingEraId, {
        name: newEraName,
        shortName: newEraShortName,
        startSortValue: newEraStart,
        endSortValue: newEraEnd,
        description: newEraDesc,
        color: newEraColor,
        parentId: newEraParentId,
      })
    } else {
      createEra(newEraParentId, newEraName, newEraShortName, newEraStart, newEraEnd, newEraDesc, newEraColor)
    }
    toggleCreateEraModal()
    setEditingEraId(null)
  }

  const handleDeleteEra = (id: string) => {
    if (confirm(t('确定要删除此纪元吗？子纪元将变为根纪元。'))) {
      deleteEra(id)
    }
  }

  const sortValueToPercent = (value: number): number => {
    const { min, max } = timelineRange
    return ((value - min) / (max - min)) * 100
  }

  return (
    <div className="timeline-workbench h-full flex flex-col bg-slate-900">
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <Clock className="w-5 h-5 text-purple-400" />
          <h2 className="text-lg font-semibold text-white">{t('时间轴')}</h2>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex shrink-0 items-center bg-white/10 rounded-lg p-1">
            <button
              onClick={() => setMode('world')}
              className={`min-w-[6.5rem] px-3 py-1.5 rounded-md text-sm transition-colors ${
                mode === 'world' ? 'bg-purple-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {t('世界时间轴')}
            </button>
            <button
              onClick={() => setMode('entry')}
              disabled={!selectedEntryId}
              className={`w-32 truncate px-3 py-1.5 rounded-md text-sm transition-colors ${
                mode === 'entry'
                  ? 'bg-purple-500 text-white'
                  : selectedEntryId
                    ? 'text-slate-300 hover:text-white'
                    : 'text-slate-500 cursor-not-allowed'
              }`}
            >
              {selectedEntryId ? selectedEntryTitleRef.current : t('条目时间轴')}
            </button>
          </div>
          <button
            onClick={handleOpenCreateEra}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white transition-colors"
          >
            <Layers className="w-4 h-4" />
            {t('纪元管理')}
          </button>
          <button
            onClick={() => {
              setNewEventEntryId(selectedEntryId || entries[0]?.id || '')
              setShowAddEventModal(true)
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-purple-500 text-white hover:bg-purple-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t('添加事件')}
          </button>
        </div>
      </div>

      <div className="timeline-view-controls" role="group" aria-label="时间线布局">
        <button aria-pressed={layout === 'line'} onClick={() => setLayout('line')}>
          {t('时间轴')}
        </button>
        <button aria-pressed={layout === 'scale'} onClick={() => setLayout('scale')}>
          {t('比例时间轴')}
        </button>
        <button aria-pressed={layout === 'list'} onClick={() => setLayout('list')}>
          {t('列表')}
        </button>
      </div>
      <div className="timeline-layout" data-layout={layout}>
        <aside className="timeline-index">
          {focusedEvent && (
            <div className="timeline-event-detail">
              <h3>{focusedEvent.title}</h3>
              {focusedEvent.pointLabel && <p>{focusedEvent.pointLabel}</p>}
              {focusedEvent.description && <p>{focusedEvent.description}</p>}
              {focusedEntry && (
                <button type="button" onClick={() => onOpenEntry(focusedEntry.id)}>
                  {t('查看条目')} · {focusedEntry.title}
                </button>
              )}
              {database && projectId && (
                <TimelineLinkPanel
                  key={focusedEvent.id}
                  event={focusedEvent}
                  events={worldTimelineEvents}
                  links={links}
                  onSelect={(id) => {
                    if (!events.some((event) => event.id === id)) setMode('world')
                    setFocusedEventId(id)
                    requestAnimationFrame(() => {
                      const marker = Array.from(
                        document.querySelectorAll<HTMLElement>('[data-timeline-event]'),
                      ).find((node) => node.dataset.timelineEvent === id)
                      marker?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                    })
                  }}
                  onSave={(target, label) =>
                    changeLinks(() => database.saveTimelineLink(projectId, focusedEvent.id, target, label))
                  }
                  onRemove={(id) => changeLinks(() => database.deleteTimelineLink(projectId, id))}
                />
              )}
            </div>
          )}
          <span className="notebook-eyebrow">STORY CHRONICLE</span>
          <h3>{t('纪元管理')}</h3>
          <p>
            {t('事件总数')} <strong>{events.length}</strong>
          </p>
          {eras.map((era) => (
            <button key={era.id} onClick={() => handleEditEra(era)}>
              <span style={{ backgroundColor: era.color }} />
              <div>
                <strong>{era.name}</strong>
                <small>
                  {era.startSortValue} — {era.endSortValue}
                </small>
              </div>
            </button>
          ))}
          <button onClick={handleOpenCreateEra}>
            <Plus size={16} />
            {t('新建纪元')}
          </button>
        </aside>
        {layout === 'scale' && events.length > 0 ? (
          <TimelineScale
            links={links}
            events={events}
            entries={entries}
            selectedId={focusedEventId}
            onSelect={setFocusedEventId}
          />
        ) : layout === 'line' && events.length > 0 ? (
          <TimelineTracks
            links={links}
            events={events}
            entries={entries}
            assets={projectAssets}
            selectedId={focusedEventId}
            onSelect={setFocusedEventId}
          />
        ) : (
          <div className="timeline-scroll flex-1 overflow-y-auto p-6">
            {events.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-500">
                <Calendar className="w-16 h-16 mb-4 opacity-50" />
                <p>{mode === 'entry' ? t('该条目暂无时间轴事件') : t('暂无世界时间轴事件')}</p>
                <p className="text-sm mt-2">{t('点击上方"添加事件"创建')}</p>
              </div>
            ) : (
              <div className="relative">
                {mode === 'world' && eras.length > 0 ? (
                  <div className="absolute left-4 top-0 bottom-0 w-8">
                    {eras.map((era) => {
                      const topPct = sortValueToPercent(Math.max(era.startSortValue, timelineRange.min))
                      const bottomPct = sortValueToPercent(Math.min(era.endSortValue, timelineRange.max))
                      const heightPct = Math.max(bottomPct - topPct, 1)
                      return (
                        <div key={era.id} className="absolute left-0 right-0 group">
                          <div
                            className="absolute left-2 right-2 rounded-full opacity-70 transition-opacity group-hover:opacity-100 cursor-pointer"
                            style={{
                              top: `${topPct}%`,
                              height: `${heightPct}%`,
                              backgroundColor: era.color,
                            }}
                            title={`${era.name} (${era.startSortValue}-${era.endSortValue})`}
                            onClick={() => handleEditEra(era)}
                          />
                          <div
                            className="timeline-era-label absolute left-8 text-xs font-medium whitespace-nowrap pointer-events-none"
                            style={{
                              top: `${topPct + heightPct / 2}%`,
                              transform: 'translateY(-50%)',
                              color: era.color,
                            }}
                          >
                            {era.shortName || era.name}
                          </div>
                        </div>
                      )
                    })}
                    <div className="absolute left-7 top-0 bottom-0 w-0.5 bg-white/10" />
                  </div>
                ) : (
                  <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-white/10" />
                )}

                {sortedGroups.map(([groupLabel, groupEvents]) => (
                  <div key={groupLabel} className="mb-8">
                    {groupLabel !== t('未分组') && !groupLabel.startsWith(t('未分组')) && (
                      <div className="flex items-center gap-4 mb-4">
                        <div className="w-16 flex-shrink-0" aria-hidden="true" />
                        <h3 className="text-sm font-medium text-slate-300">{groupLabel}</h3>
                      </div>
                    )}

                    {groupEvents.map((event) => (
                      <div key={event.id} className="relative flex gap-4 mb-4">
                        <div className="relative w-16 flex-shrink-0">
                          <div
                            className={`absolute left-6 top-2 w-4 h-4 rounded-full border-2 border-slate-900 shadow-lg ${getEventColor(event.sortValue)}`}
                            style={getEventDotStyle(event.sortValue)}
                          />
                        </div>

                        <div className="timeline-event-card flex-1 bg-slate-800/50 rounded-xl border border-white/10 p-4 hover:border-white/20 transition-colors">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-400">
                                  {event.sortValue}
                                </span>
                                {event.era && (
                                  <span
                                    className="text-xs px-2 py-0.5 rounded-full"
                                    style={{
                                      backgroundColor: `${event.era.color}20`,
                                      color: event.era.color,
                                      border: `1px solid ${event.era.color}40`,
                                    }}
                                  >
                                    {event.era.shortName || event.era.name}
                                  </span>
                                )}
                                {event.entry && (
                                  <span
                                    className="text-xs px-2 py-0.5 rounded-full cursor-pointer hover:bg-white/10 transition-colors"
                                    onClick={() => selectEntry(event.entry!.id)}
                                  >
                                    <span
                                      className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${getEntryTypeColor(event.entry!.type)}`}
                                    />
                                    {event.entry.title}
                                  </span>
                                )}
                              </div>
                              <h4>
                                <button
                                  type="button"
                                  className="text-white font-medium"
                                  onClick={() => setFocusedEventId(event.id)}
                                >
                                  {event.title}
                                </button>
                              </h4>
                              {event.description && (
                                <p className="text-sm text-slate-400 mt-2">{event.description}</p>
                              )}
                            </div>
                            <button
                              onClick={() => deleteTimelineEvent(event.id)}
                              className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-500 hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {showAddEventModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md bg-slate-800 rounded-xl border border-white/10 shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-xl font-bold text-white">{t('添加时间轴事件')}</h2>
              <button
                onClick={() => setShowAddEventModal(false)}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors"
              >
                <span className="text-slate-400">×</span>
              </button>
            </div>
            <div className="p-6 space-y-4">
              {mode === 'world' && (
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">{t('关联条目')}</label>
                  <select
                    value={newEventEntryId}
                    onChange={(event) => setNewEventEntryId(event.target.value)}
                    className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-purple-500/50 transition-colors"
                  >
                    {entries.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.title} ({entry.type})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('时间点标签')}</label>
                <input
                  type="text"
                  value={newEventPointLabel}
                  onChange={(e) => setNewEventPointLabel(e.target.value)}
                  placeholder={t('例如：故事开端、第一章')}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('事件标题 *')}</label>
                <input
                  type="text"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder={t('事件名称')}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('排序值')}</label>
                <input
                  type="number"
                  value={newEventSortValue}
                  onChange={(e) => setNewEventSortValue(Number(e.target.value))}
                  placeholder={t('用于时间排序，越小越靠前')}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('描述')}</label>
                <textarea
                  value={newEventDescription}
                  onChange={(e) => setNewEventDescription(e.target.value)}
                  placeholder={t('事件详情描述...')}
                  rows={3}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 transition-colors resize-none"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowAddEventModal(false)}
                  className="flex-1 px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 transition-colors"
                >
                  {t('取消')}
                </button>
                <button
                  onClick={handleAddEvent}
                  disabled={!newEventTitle || (mode === 'world' && !newEventEntryId)}
                  className="flex-1 px-4 py-3 rounded-lg bg-purple-500 text-white hover:bg-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {t('添加事件')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreateEraModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-lg bg-slate-800 rounded-xl border border-white/10 shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-xl font-bold text-white">{editingEraId ? t('编辑纪元') : t('创建纪元')}</h2>
              <button
                onClick={toggleCreateEraModal}
                className="p-2 rounded-lg hover:bg-white/10 transition-colors"
              >
                <span className="text-slate-400">×</span>
              </button>
            </div>

            {!editingEraId && eras.length > 0 && (
              <div className="px-6 pt-4">
                <div className="mb-3 text-sm font-medium text-slate-400">
                  {t('现有纪元（点击编辑/删除）：')}
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto mb-4">
                  {eras.map((era) => (
                    <div
                      key={era.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div
                          className="w-4 h-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: era.color }}
                        />
                        <span className="text-sm text-white truncate">
                          {era.name}
                          <span className="text-slate-500 ml-1">
                            ({era.startSortValue}-{era.endSortValue})
                          </span>
                        </span>
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <button
                          onClick={() => handleEditEra(era)}
                          className="px-2 py-1 text-xs rounded bg-white/10 text-slate-300 hover:bg-white/20 transition-colors"
                        >
                          {t('编辑')}
                        </button>
                        <button
                          onClick={() => handleDeleteEra(era.id)}
                          className="px-2 py-1 text-xs rounded bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
                        >
                          {t('删除')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('父纪元')}</label>
                <select
                  value={newEraParentId || ''}
                  onChange={(e) => setNewEraParentId(e.target.value || null)}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-purple-500/50 transition-colors"
                >
                  <option value="">{t('无（根纪元）')}</option>
                  {eras
                    .filter((e) => e.id !== editingEraId)
                    .map((era) => (
                      <option key={era.id} value={era.id}>
                        {era.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">{t('名称 *')}</label>
                  <input
                    type="text"
                    value={newEraName}
                    onChange={(e) => setNewEraName(e.target.value)}
                    placeholder={t('例如：第三纪元')}
                    className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">{t('简称')}</label>
                  <input
                    type="text"
                    value={newEraShortName}
                    onChange={(e) => setNewEraShortName(e.target.value)}
                    placeholder={t('例如：三纪')}
                    className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">{t('起始 sort 值')}</label>
                  <input
                    type="number"
                    value={newEraStart}
                    onChange={(e) => setNewEraStart(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-purple-500/50 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">{t('结束 sort 值')}</label>
                  <input
                    type="number"
                    value={newEraEnd}
                    onChange={(e) => setNewEraEnd(Number(e.target.value))}
                    className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-purple-500/50 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('描述')}</label>
                <textarea
                  value={newEraDesc}
                  onChange={(e) => setNewEraDesc(e.target.value)}
                  placeholder={t('纪元描述...')}
                  rows={2}
                  className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 transition-colors resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">{t('颜色')}</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={newEraColor}
                    onChange={(e) => setNewEraColor(e.target.value)}
                    className="w-12 h-12 rounded-lg cursor-pointer border border-white/10 bg-transparent"
                  />
                  <input
                    type="text"
                    value={newEraColor}
                    onChange={(e) => setNewEraColor(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-purple-500/50 transition-colors font-mono"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={toggleCreateEraModal}
                  className="flex-1 px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 transition-colors"
                >
                  {t('取消')}
                </button>
                <button
                  onClick={handleSaveEra}
                  disabled={!newEraName}
                  className="flex-1 px-4 py-3 rounded-lg bg-purple-500 text-white hover:bg-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {editingEraId ? t('保存修改') : t('创建纪元')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

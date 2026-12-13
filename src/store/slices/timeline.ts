import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** timeline 状态操作；通过 set/get 显式连接其余切片。 */
export const createTimelineSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'fetchTimelineEvents'
    | 'fetchWorldTimelineEvents'
    | 'createTimelineEvent'
    | 'deleteTimelineEvent'
    | 'fetchEras'
    | 'createEra'
    | 'updateEra'
    | 'deleteEra'
    | 'toggleCreateEraModal'
  >
> = (set, get) => ({
  fetchTimelineEvents: async (entryId) => {
    const { database } = get()
    if (!database) return

    const events = await database.getTimelineEvents(entryId)
    if (get().selectedEntryId === entryId) set({ entryTimelineEvents: events })
  },
  fetchWorldTimelineEvents: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const events = await database.getAllTimelineEvents(currentProject.id)
    set({ worldTimelineEvents: events })
  },
  createTimelineEvent: async (entryId, pointLabel, title, sortValue, description = '') => {
    const { database } = get()
    if (!database) return

    await database.createTimelineEvent(entryId, pointLabel, title, sortValue, description)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchTimelineEvents(entryId)
    await get().fetchWorldTimelineEvents()
  },
  deleteTimelineEvent: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteTimelineEvent(id)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    const selectedId = get().selectedEntryId
    if (selectedId) {
      await get().fetchTimelineEvents(selectedId)
    }
    await get().fetchWorldTimelineEvents()
  },
  fetchEras: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return
    const eras = await database.listEras(currentProject.id)
    const eraTree = await database.buildEraTree(currentProject.id)
    set({ eras, eraTree })
  },
  createEra: async (parentId, name, shortName, start, end, desc = '', color = '#6366f1') => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return
    await database.createEra(currentProject.id, parentId, name, shortName, start, end, desc, color)
    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
    await get().fetchEras()
  },
  updateEra: async (id, updates) => {
    const { database } = get()
    if (!database) return
    await database.updateEra(id, updates)
    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
    await get().fetchEras()
  },
  deleteEra: async (id) => {
    const { database } = get()
    if (!database) return
    await database.deleteEra(id)
    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
    await get().fetchEras()
  },
  toggleCreateEraModal: () => {
    set((state) => ({ showCreateEraModal: !state.showCreateEraModal }))
  },
})

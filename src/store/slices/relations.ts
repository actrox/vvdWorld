import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** relations 状态操作；通过 set/get 显式连接其余切片。 */
export const createRelationsSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'fetchRelations'
    | 'fetchEntryRelations'
    | 'fetchBacklinks'
    | 'createRelation'
    | 'updateRelation'
    | 'deleteRelation'
    | 'addBacklink'
  >
> = (set, get) => ({
  fetchRelations: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const relations = await database.getRelations(currentProject.id)
    set({ relations })
  },
  fetchEntryRelations: async (entryId) => {
    const { database } = get()
    if (!database) return

    const relations = await database.getEntryRelations(entryId)
    if (get().selectedEntryId === entryId) set({ entryRelations: relations })
  },
  fetchBacklinks: async (entryId) => {
    const { database } = get()
    if (!database) return

    const backlinks = await database.getBacklinks(entryId)
    if (get().selectedEntryId === entryId) set({ backlinks })
  },
  createRelation: async (sourceEntryId, targetEntryId, type, note = '') => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    await database.createRelation(currentProject.id, sourceEntryId, targetEntryId, type, note)

    await get().fetchRelations()
    const selectedId = get().selectedEntryId
    if (selectedId) await get().fetchEntryRelations(selectedId)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  updateRelation: async (id, updates) => {
    const { database } = get()
    if (!database) return

    await database.updateRelation(id, updates)

    await get().fetchRelations()
    const selectedId = get().selectedEntryId
    if (selectedId) await get().fetchEntryRelations(selectedId)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  deleteRelation: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteRelation(id)

    set((state) => ({
      relations: state.relations.filter((relation) => relation.id !== id),
      entryRelations: state.entryRelations.filter((relation) => relation.id !== id),
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  addBacklink: async (sourceEntryId, targetEntryId, linkText = '') => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    await database.addBacklink(currentProject.id, sourceEntryId, targetEntryId, linkText)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchBacklinks(targetEntryId)
  },
})

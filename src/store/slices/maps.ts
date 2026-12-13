import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** maps 状态操作；通过 set/get 显式连接其余切片。 */
export const createMapsSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'fetchAnchors'
    | 'createAnchor'
    | 'deleteAnchor'
    | 'updateEntryMapPosition'
    | 'updateEntryAnchor'
    | 'fetchMapEntries'
    | 'setMapImageAssetId'
  >
> = (set, get) => ({
  fetchAnchors: async (entryId) => {
    const { database } = get()
    if (!database) return

    const anchors = await database.getAnchors(entryId)
    if (get().selectedEntryId === entryId) set({ anchors })
  },
  createAnchor: async (entryId, label, x, y, notes = '') => {
    const { database } = get()
    if (!database) return

    await database.createAnchor(entryId, label, x, y, notes)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchAnchors(entryId)
  },
  deleteAnchor: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteAnchor(id)

    set((state) => ({
      anchors: state.anchors.filter((anchor) => anchor.id !== id),
      entries: state.entries.map((entry) => (entry.anchorId === id ? { ...entry, anchorId: null } : entry)),
      mapEntries: state.mapEntries.map((entry) =>
        entry.anchorId === id ? { ...entry, anchorId: null } : entry,
      ),
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  updateEntryMapPosition: async (entryId, x, y) => {
    const { database } = get()
    if (!database) return

    await database.updateEntryMapPosition(entryId, x, y)
    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.id === entryId ? { ...entry, mapPositionX: x, mapPositionY: y } : entry,
      ),
      mapEntries: state.mapEntries.map((entry) =>
        entry.id === entryId ? { ...entry, mapPositionX: x, mapPositionY: y } : entry,
      ),
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchMapEntries()
  },
  updateEntryAnchor: async (entryId, anchorId) => {
    const { database } = get()
    if (!database) return

    await database.updateEntryAnchor(entryId, anchorId)

    set((state) => ({
      entries: state.entries.map((entry) => (entry.id === entryId ? { ...entry, anchorId } : entry)),
      mapEntries: state.mapEntries.map((entry) => (entry.id === entryId ? { ...entry, anchorId } : entry)),
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  fetchMapEntries: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const entries = await database.getEntriesWithMapPosition(currentProject.id)
    set({ mapEntries: entries })
  },
  setMapImageAssetId: (assetId) => {
    set({ mapImageAssetId: assetId })
  },
})

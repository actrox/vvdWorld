import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** assets 状态操作；通过 set/get 显式连接其余切片。 */
export const createAssetsSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<AppActions, 'createAsset' | 'deleteAsset' | 'setEntryCoverAsset'>
> = (set, get) => ({
  createAsset: async (kind, filename, relativePath, mimeType, size, checksum) => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    await database.createAsset(currentProject.id, kind, filename, relativePath, mimeType, size, checksum)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchProjectAssets()
  },
  deleteAsset: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteAsset(id)

    set((state) => ({
      projectAssets: state.projectAssets.filter((asset) => asset.id !== id),
      entries: state.entries.map((entry) =>
        entry.coverAssetId === id ? { ...entry, coverAssetId: null } : entry,
      ),
      mapEntries: state.mapEntries.map((entry) =>
        entry.coverAssetId === id ? { ...entry, coverAssetId: null } : entry,
      ),
      mapImageAssetId: state.mapImageAssetId === id ? null : state.mapImageAssetId,
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  setEntryCoverAsset: async (entryId, assetId) => {
    const { database } = get()
    if (!database) return

    await database.updateEntryCoverAsset(entryId, assetId)

    set((state) => ({
      entries: state.entries.map((entry) =>
        entry.id === entryId ? { ...entry, coverAssetId: assetId } : entry,
      ),
      mapEntries: state.mapEntries.map((entry) =>
        entry.id === entryId ? { ...entry, coverAssetId: assetId } : entry,
      ),
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
})

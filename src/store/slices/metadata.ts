import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** metadata 状态操作；通过 set/get 显式连接其余切片。 */
export const createMetadataSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'fetchTags'
    | 'fetchEntryTags'
    | 'fetchEntryAliases'
    | 'createTag'
    | 'updateTag'
    | 'deleteTag'
    | 'addTagToEntry'
    | 'removeTagFromEntry'
    | 'createAlias'
    | 'deleteAlias'
    | 'searchByTag'
  >
> = (set, get) => ({
  fetchTags: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const tags = await database.getTags(currentProject.id)
    set({ tags })
  },
  fetchEntryTags: async (entryId) => {
    const { database } = get()
    if (!database) return

    const tags = await database.getEntryTags(entryId)
    if (get().selectedEntryId === entryId) set({ entryTags: tags })
  },
  fetchEntryAliases: async (entryId) => {
    const { database } = get()
    if (!database) return

    const aliases = await database.getEntryAliases(entryId)
    if (get().selectedEntryId === entryId) set({ entryAliases: aliases })
  },
  createTag: async (name, color) => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    await database.createTag(currentProject.id, name, color)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchTags()
  },
  updateTag: async (id, name, color) => {
    const { database } = get()
    if (!database) return

    await database.updateTag(id, name, color)

    await get().fetchTags()
    const selectedId = get().selectedEntryId
    if (selectedId) await get().fetchEntryTags(selectedId)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  deleteTag: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteTag(id)

    set((state) => ({
      tags: state.tags.filter((tag) => tag.id !== id),
      entryTags: state.entryTags.filter((tag) => tag.id !== id),
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  addTagToEntry: async (entryId, tagId) => {
    const { database } = get()
    if (!database) return

    await database.addTagToEntry(entryId, tagId)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchEntryTags(entryId)
  },
  removeTagFromEntry: async (entryId, tagId) => {
    const { database } = get()
    if (!database) return

    await database.removeTagFromEntry(entryId, tagId)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchEntryTags(entryId)
  },
  createAlias: async (entryId, value) => {
    const { database } = get()
    if (!database) return

    await database.createAlias(entryId, value)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchEntryAliases(entryId)
  },
  deleteAlias: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteAlias(id)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    const selectedId2 = get().selectedEntryId
    if (selectedId2) {
      await get().fetchEntryAliases(selectedId2)
    }
  },
  searchByTag: async (tagId) => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return []

    return await database.searchByTag(currentProject.id, tagId)
  },
})

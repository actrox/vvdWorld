import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** entries 状态操作；通过 set/get 显式连接其余切片。 */
export const createEntriesSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'createEntry'
    | 'updateEntry'
    | 'deleteEntry'
    | 'selectEntry'
    | 'setSearchQuery'
    | 'toggleCreateEntryModal'
    | 'fetchEntries'
    | 'fullTextSearch'
  >
> = (set, get) => ({
  createEntry: async (type, title, summary = '', content = '') => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const entry = await database.createEntry(currentProject.id, type, title, summary, content)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    set((state) => ({
      entries: [entry, ...state.entries],
      showCreateEntryModal: false,
    }))
  },
  updateEntry: async (id, updates) => {
    const { database } = get()
    if (!database) return

    await database.updateEntry(id, updates)
    const updatedEntry = await database.getEntry(id)

    if (updatedEntry) {
      set((state) => ({
        entries: state.entries.map((entry) => (entry.id === id ? updatedEntry : entry)),
        mapEntries: state.mapEntries.map((entry) => (entry.id === id ? updatedEntry : entry)),
        searchResults: [],
        backlinks: state.backlinks.map((backlink) =>
          backlink.entry.id === id ? { ...backlink, entry: updatedEntry } : backlink,
        ),
      }))
    }

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  deleteEntry: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteEntry(id)

    set((state) => ({
      entries: state.entries.filter((entry) => entry.id !== id),
      mapEntries: state.mapEntries.filter((entry) => entry.id !== id),
      worldTimelineEvents: state.worldTimelineEvents.filter((event) => event.entryId !== id),
      entryTimelineEvents: state.entryTimelineEvents.filter((event) => event.entryId !== id),
      relations: state.relations.filter(
        (relation) => relation.sourceEntryId !== id && relation.targetEntryId !== id,
      ),
      searchResults: state.searchResults.filter((entry) => entry.id !== id),
      selectedEntryId: state.selectedEntryId === id ? null : state.selectedEntryId,
      entryTags: state.selectedEntryId === id ? [] : state.entryTags,
      entryAliases: state.selectedEntryId === id ? [] : state.entryAliases,
      entryRelations: state.entryRelations.filter(
        (relation) => relation.sourceEntryId !== id && relation.targetEntryId !== id,
      ),
      backlinks: state.backlinks.filter((backlink) => backlink.entry.id !== id),
      anchors: state.selectedEntryId === id ? [] : state.anchors,
      entryFieldValues: state.selectedEntryId === id ? [] : state.entryFieldValues,
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
  selectEntry: (id) => {
    set({
      selectedEntryId: id,
      entryTags: [],
      entryAliases: [],
      entryRelations: [],
      backlinks: [],
      entryFieldValues: [],
      anchors: [],
      entryTimelineEvents: [],
    })
    if (id) {
      void get().fetchEntryTags(id)
      void get().fetchEntryAliases(id)
      void get().fetchEntryRelations(id)
      void get().fetchBacklinks(id)
      void get().fetchEntryFieldValues(id)
      void get().fetchAnchors(id)
    }
  },
  setSearchQuery: (query) => {
    set({ searchQuery: query })
  },
  toggleCreateEntryModal: () => {
    set((state) => ({ showCreateEntryModal: !state.showCreateEntryModal }))
  },
  fetchEntries: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const entries = await database.listEntries(currentProject.id)
    set({ entries })
  },
  fullTextSearch: async (query) => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const results = await database.fullTextSearch(currentProject.id, query)
    set({ searchResults: results })
  },
})

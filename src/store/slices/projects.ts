import { RecentProject } from '@/types'
import {
  Database,
  loadProjectData,
  saveRecentProjects as dbSaveRecentProjects,
  loadRecentProjects as dbLoadRecentProjects,
  deleteStoredProject,
} from '@/lib/storage/database'
import {
  EXAMPLE_PROJECT_DESCRIPTION,
  EXAMPLE_PROJECT_NAME,
  enhanceMysteryRevivalWorld,
  ensureExampleCovers,
  seedMysteryRevivalWorld,
} from '@/lib/defaultWorld'
import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** projects 状态操作；通过 set/get 显式连接其余切片。 */
export const createProjectsSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'initializeDatabase'
    | 'loadRecentProjects'
    | 'saveRecentProjects'
    | 'deleteProject'
    | 'createProject'
    | 'openExampleProject'
    | 'openProject'
    | 'closeProject'
    | 'toggleCreateProjectModal'
    | 'toggleOpenProjectModal'
    | 'fetchProjectAssets'
  >
> = (set, get) => ({
  initializeDatabase: async () => {
    const db = new Database()
    await db.open()
    set({ database: db })
    await get().loadRecentProjects()
  },
  loadRecentProjects: async () => {
    const list = await dbLoadRecentProjects()
    if (Array.isArray(list)) {
      set({ recentProjects: list as RecentProject[] })
    }
  },
  saveRecentProjects: async () => {
    const { recentProjects } = get()
    await dbSaveRecentProjects(recentProjects)
  },
  deleteProject: async (projectId) => {
    await deleteStoredProject(projectId)
    set((state) => ({
      recentProjects: state.recentProjects.filter((p) => p.id !== projectId),
    }))
    await get().saveRecentProjects()
    if (get().currentProject?.id === projectId) {
      get().closeProject()
    }
  },
  createProject: async (name, description = '', mode = 'free') => {
    const { database } = get()
    if (!database) {
      await get().initializeDatabase()
    }

    const db = get().database!
    const project = await db.createProject(name, description, mode)

    const now = new Date().toISOString()
    const recentProjects = get().recentProjects
    const updatedRecent = [
      { id: project.id, name: project.name, path: project.slug, mode: project.mode, lastOpened: now },
      ...recentProjects.filter((p) => p.id !== project.id),
    ].slice(0, 20)

    set({
      recentProjects: updatedRecent,
      currentProject: project,
      lastSaveTime: null,
      saveStatus: 'idle',
      saveError: null,
      showCreateProjectModal: false,
      entries: [],
      tags: [],
      relations: [],
      selectedEntryId: null,
      entryTags: [],
      entryAliases: [],
      projectAssets: [],
      mapImageAssetId: null,
      mapEntries: [],
      entryRelations: [],
      backlinks: [],
      searchResults: [],
      fieldSchemas: [],
      entryFieldValues: [],
      eras: [],
      eraTree: [],
    })

    await get().fetchEntries()
    await get().fetchTags()
    await get().fetchRelations()
    await get().fetchFieldSchemas()
    await get().fetchEras()
    await get().saveProject()
  },
  openExampleProject: async () => {
    const existing = get().recentProjects.find((project) => project.name === EXAMPLE_PROJECT_NAME)
    if (existing && (await loadProjectData(existing.id))) {
      await get().openProject(existing.id)
      await get().fetchProjectAssets()

      const { database, currentProject } = get()
      if (database && currentProject) {
        await enhanceMysteryRevivalWorld(database, currentProject.id)
        await ensureExampleCovers(database, currentProject.id)

        await Promise.all([
          get().fetchProjectAssets(),
          get().fetchEntries(),
          get().fetchTags(),
          get().fetchRelations(),
          get().fetchMapEntries(),
          get().fetchFieldSchemas(),
          get().fetchTemplates(),
          get().fetchEras(),
        ])
        await get().saveProject()
      }
      return
    }

    await get().createProject(EXAMPLE_PROJECT_NAME, EXAMPLE_PROJECT_DESCRIPTION)
    const { database, currentProject } = get()
    if (!database || !currentProject) throw new Error('示例世界初始化失败')

    const { mapAssetId } = await seedMysteryRevivalWorld(database, currentProject.id)
    set({ mapImageAssetId: mapAssetId })
    await Promise.all([
      get().fetchEntries(),
      get().fetchTags(),
      get().fetchRelations(),
      get().fetchProjectAssets(),
      get().fetchMapEntries(),
      get().fetchFieldSchemas(),
      get().fetchTemplates(),
      get().fetchEras(),
    ])
    await get().saveProject()
  },
  openProject: async (projectId) => {
    const loaded = await loadProjectData(projectId)
    if (!loaded) return

    const db = new Database()
    await db.importDatabase(loaded.dbData)
    loaded.project.mode = db.getProjectMode(loaded.project.id)

    const now = new Date().toISOString()
    const { recentProjects } = get()
    const updatedRecent = [
      {
        id: loaded.project.id,
        name: loaded.project.name,
        path: loaded.project.slug,
        mode: loaded.project.mode,
        lastOpened: now,
      },
      ...recentProjects.filter((p) => p.id !== loaded.project.id),
    ].slice(0, 20)
    set({ recentProjects: updatedRecent })
    await get().saveRecentProjects()

    set({
      database: db,
      currentProject: loaded.project,
      lastSaveTime: null,
      saveStatus: 'idle',
      saveError: null,
      showOpenProjectModal: false,
      entries: [],
      tags: [],
      relations: [],
      selectedEntryId: null,
      entryTags: [],
      entryAliases: [],
      projectAssets: [],
      mapImageAssetId: null,
      mapEntries: [],
      entryRelations: [],
      backlinks: [],
      searchResults: [],
      fieldSchemas: [],
      entryFieldValues: [],
      eras: [],
      eraTree: [],
    })

    await get().fetchEntries()
    await get().fetchTags()
    await get().fetchRelations()
    await get().fetchFieldSchemas()
    await get().fetchEras()
  },
  closeProject: () => {
    const { database } = get()
    if (database) {
      database.close()
    }
    set({
      database: null,
      currentProject: null,
      lastSaveTime: null,
      saveStatus: 'idle',
      saveError: null,
      entries: [],
      tags: [],
      relations: [],
      selectedEntryId: null,
      entryTags: [],
      entryAliases: [],
      projectAssets: [],
      mapImageAssetId: null,
      mapEntries: [],
      entryRelations: [],
      backlinks: [],
      searchResults: [],
      fieldSchemas: [],
      entryFieldValues: [],
      eras: [],
      eraTree: [],
    })
  },
  toggleCreateProjectModal: () => {
    set((state) => ({ showCreateProjectModal: !state.showCreateProjectModal }))
  },
  toggleOpenProjectModal: () => {
    set((state) => ({ showOpenProjectModal: !state.showOpenProjectModal }))
  },
  fetchProjectAssets: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const assets = await database.getAssets(currentProject.id)
    set({ projectAssets: assets })
  },
})

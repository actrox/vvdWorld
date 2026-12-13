import { create } from 'zustand'
import type { AppStore } from './contracts'
import { createProjectsSlice } from './slices/projects'
import { createEntriesSlice } from './slices/entries'
import { createMetadataSlice } from './slices/metadata'
import { createRelationsSlice } from './slices/relations'
import { createAssetsSlice } from './slices/assets'
import { createMapsSlice } from './slices/maps'
import { createTimelineSlice } from './slices/timeline'
import { createTemplatesSlice } from './slices/templates'
import { createPersistenceSlice } from './slices/persistence'
/** 唯一状态组装入口；领域规则不反向读取此 Store。 */
export const useStore = create<AppStore>((...args) => ({
  database: null,
  currentProject: null,
  entries: [],
  tags: [],
  relations: [],
  searchQuery: '',
  selectedEntryId: null,
  showCreateProjectModal: false,
  showOpenProjectModal: false,
  showCreateEntryModal: false,
  autoSaveEnabled: true,
  lastSaveTime: null,
  saveStatus: 'idle',
  saveError: null,
  entryTags: [],
  entryAliases: [],
  projectAssets: [],
  entryRelations: [],
  backlinks: [],
  searchResults: [],
  anchors: [],
  entryTimelineEvents: [],
  worldTimelineEvents: [],
  mapImageAssetId: null,
  mapEntries: [],
  templates: [],
  recentProjects: [],
  fieldSchemas: [],
  entryFieldValues: [],
  eras: [],
  eraTree: [],
  showCreateEraModal: false,
  ...createProjectsSlice(...args),
  ...createEntriesSlice(...args),
  ...createMetadataSlice(...args),
  ...createRelationsSlice(...args),
  ...createAssetsSlice(...args),
  ...createMapsSlice(...args),
  ...createTimelineSlice(...args),
  ...createTemplatesSlice(...args),
  ...createPersistenceSlice(...args),
}))

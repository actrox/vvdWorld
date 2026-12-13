import {
  Project,
  Entry,
  EntryType,
  Tag,
  Relation,
  Alias,
  Asset,
  Anchor,
  TimelineEvent,
  Template,
  RecentProject,
  CustomFieldSchema,
  CustomFieldValue,
  Era,
} from '@/types'
import { Database } from '@/lib/storage/database'
export interface AppState {
  database: Database | null
  currentProject: Project | null
  entries: Entry[]
  tags: Tag[]
  relations: Relation[]
  searchQuery: string
  selectedEntryId: string | null
  showCreateProjectModal: boolean
  showOpenProjectModal: boolean
  showCreateEntryModal: boolean
  autoSaveEnabled: boolean
  lastSaveTime: string | null
  saveStatus: 'idle' | 'saving' | 'saved' | 'error'
  saveError: string | null
  entryTags: Tag[]
  entryAliases: Alias[]
  projectAssets: Asset[]
  entryRelations: Relation[]
  backlinks: { entry: Entry; linkText: string }[]
  searchResults: Entry[]
  anchors: Anchor[]
  entryTimelineEvents: TimelineEvent[]
  worldTimelineEvents: TimelineEvent[]
  mapImageAssetId: string | null
  mapEntries: Entry[]
  templates: Template[]
  recentProjects: RecentProject[]
  fieldSchemas: CustomFieldSchema[]
  entryFieldValues: CustomFieldValue[]
  eras: Era[]
  eraTree: Array<Era & { children: Era[] }>
  showCreateEraModal: boolean
}
export interface AppActions {
  initializeDatabase: () => Promise<void>
  createProject: (name: string, description?: string, mode?: Project['mode']) => Promise<void>
  openExampleProject: () => Promise<void>
  openProject: (projectId: string) => Promise<void>
  closeProject: () => void
  createEntry: (type: EntryType, title: string, summary?: string, content?: string) => Promise<void>
  updateEntry: (
    id: string,
    updates: Partial<Pick<Entry, 'title' | 'summary' | 'content' | 'status' | 'visibility'>>,
  ) => Promise<void>
  deleteEntry: (id: string) => Promise<void>
  selectEntry: (id: string | null) => void
  setSearchQuery: (query: string) => void
  toggleCreateProjectModal: () => void
  toggleOpenProjectModal: () => void
  toggleCreateEntryModal: () => void
  fetchEntries: () => Promise<void>
  fetchTags: () => Promise<void>
  fetchRelations: () => Promise<void>
  fetchEntryTags: (entryId: string) => Promise<void>
  fetchEntryAliases: (entryId: string) => Promise<void>
  fetchProjectAssets: () => Promise<void>
  fetchEntryRelations: (entryId: string) => Promise<void>
  fetchBacklinks: (entryId: string) => Promise<void>
  createTag: (name: string, color?: string) => Promise<void>
  updateTag: (id: string, name: string, color?: string) => Promise<void>
  deleteTag: (id: string) => Promise<void>
  addTagToEntry: (entryId: string, tagId: string) => Promise<void>
  removeTagFromEntry: (entryId: string, tagId: string) => Promise<void>
  createAlias: (entryId: string, value: string) => Promise<void>
  deleteAlias: (id: string) => Promise<void>
  createAsset: (
    kind: string,
    filename: string,
    relativePath: string,
    mimeType: string,
    size: number,
    checksum?: string,
  ) => Promise<void>
  deleteAsset: (id: string) => Promise<void>
  setEntryCoverAsset: (entryId: string, assetId: string | null) => Promise<void>
  createRelation: (sourceEntryId: string, targetEntryId: string, type: string, note?: string) => Promise<void>
  updateRelation: (
    id: string,
    updates: Partial<Pick<Relation, 'type' | 'direction' | 'note'>>,
  ) => Promise<void>
  deleteRelation: (id: string) => Promise<void>
  addBacklink: (sourceEntryId: string, targetEntryId: string, linkText?: string) => Promise<void>
  fullTextSearch: (query: string) => Promise<void>
  searchByTag: (tagId: string) => Promise<Entry[]>
  saveProject: () => Promise<boolean>
  fetchAnchors: (entryId: string) => Promise<void>
  createAnchor: (entryId: string, label: string, x: number, y: number, notes?: string) => Promise<void>
  deleteAnchor: (id: string) => Promise<void>
  updateEntryMapPosition: (entryId: string, x: number | null, y: number | null) => Promise<void>
  updateEntryAnchor: (entryId: string, anchorId: string | null) => Promise<void>
  fetchMapEntries: () => Promise<void>
  setMapImageAssetId: (assetId: string | null) => void
  fetchTimelineEvents: (entryId: string) => Promise<void>
  fetchWorldTimelineEvents: () => Promise<void>
  createTimelineEvent: (
    entryId: string,
    pointLabel: string,
    title: string,
    sortValue: number,
    description?: string,
  ) => Promise<void>
  deleteTimelineEvent: (id: string) => Promise<void>
  fetchTemplates: () => Promise<void>
  createTemplate: (
    name: string,
    type: EntryType,
    description: string,
    content: string,
    tags: string[],
    aliases: string[],
  ) => Promise<void>
  updateTemplate: (
    id: string,
    name: string,
    type: EntryType,
    description: string,
    content: string,
    tags: string[],
    aliases: string[],
  ) => Promise<void>
  deleteTemplate: (id: string) => Promise<void>
  loadRecentProjects: () => Promise<void>
  saveRecentProjects: () => Promise<void>
  deleteProject: (projectId: string) => Promise<void>
  fetchFieldSchemas: (entryType?: EntryType) => Promise<void>
  fetchEntryFieldValues: (entryId: string) => Promise<void>
  saveFieldValue: (entryId: string, fieldId: string, value: unknown) => Promise<void>
  createCustomField: (schema: Omit<CustomFieldSchema, 'id'> & { id?: string }) => Promise<void>
  deleteCustomField: (schemaId: string) => Promise<void>
  exportProjectJSON: () => Promise<void>
  importProjectJSON: (file: File) => Promise<void>
  getProjectBackupJSON: () => Promise<string>
  importProjectBackupJSON: (text: string) => Promise<Project>
  fetchEras: () => Promise<void>
  createEra: (
    parentId: string | null,
    name: string,
    shortName: string,
    start: number,
    end: number,
    desc?: string,
    color?: string,
  ) => Promise<void>
  updateEra: (
    id: string,
    updates: Partial<
      Pick<
        Era,
        'name' | 'shortName' | 'startSortValue' | 'endSortValue' | 'description' | 'color' | 'parentId'
      >
    >,
  ) => Promise<void>
  deleteEra: (id: string) => Promise<void>
  toggleCreateEraModal: () => void
}
export type AppStore = AppState & AppActions

import { SCHEMA_VERSION, INITIAL_SQL, migrations } from '@/infrastructure/persistence/schema'
import {
  commitCharacter,
  readCharacterProfile,
  readStudio,
  writeStudio,
} from '@/infrastructure/persistence/characterRepository'
import { type ProfileFields, type CharacterProfile } from '@/modules/characters/domain/profile'
import initSqlJs, { Database as SqlJsDatabase, SqlJsStatic, SqlValue } from 'sql.js'
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import { Project, EntryType } from '@/types'
import { generateId, generateSlug, getNow } from '@/lib/utils'
import { emptyNovel, textToHtml, validateNovel, type NovelDocument } from '@/features/novel/model'
import { emptyStudio, validateStudio, remapStudio, type StudioDocument } from '@/features/studio/model'
import { cachedAssetData } from '@/lib/assetSources'
export {
  saveProjectData,
  loadProjectData,
  saveRecentProjects,
  loadRecentProjects,
  listStoredProjects,
  deleteStoredProject,
} from '@/infrastructure/persistence/projectFiles'
import { EntryRepository } from '@/infrastructure/persistence/EntryRepository'
import { MetadataRepository } from '@/infrastructure/persistence/MetadataRepository'
import { AssetRepository } from '@/infrastructure/persistence/AssetRepository'
import { RelationRepository } from '@/infrastructure/persistence/RelationRepository'
import { MapRepository } from '@/infrastructure/persistence/MapRepository'
import { TimelineRepository } from '@/infrastructure/persistence/TimelineRepository'
import { TemplateRepository } from '@/infrastructure/persistence/TemplateRepository'
let sqlJsInstance: SqlJsStatic | null = null

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsInstance) {
    sqlJsInstance = await initSqlJs({
      locateFile: () => sqlWasmUrl,
    })
  }
  return sqlJsInstance
}

export class Database {
  private db: SqlJsDatabase | null = null

  async open(): Promise<void> {
    const SQL = await getSqlJs()
    this.db = new SQL.Database()
    await this.init()
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close()
      this.db = null
    }
  }

  async init(): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('PRAGMA foreign_keys = ON')
    this.db.run(INITIAL_SQL)

    const versionResult = this.db.exec('PRAGMA user_version')
    let currentVersion = 0
    if (versionResult.length > 0 && versionResult[0].values.length > 0) {
      currentVersion = versionResult[0].values[0][0] as number
    }

    if (currentVersion < SCHEMA_VERSION) {
      for (const migration of migrations) {
        if (migration.fromVersion >= currentVersion && migration.toVersion <= SCHEMA_VERSION) {
          for (const sql of migration.sql) {
            this.db.run(sql)
          }
        }
      }
      this.db.run(`PRAGMA user_version = ${SCHEMA_VERSION}`)
    }
  }

  async createProject(
    name: string,
    description: string = '',
    mode: Project['mode'] = 'free',
  ): Promise<Project> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('proj')
    const slug = generateSlug(name)
    const now = getNow()

    const project: Project = {
      mode,
      id,
      name,
      slug,
      description,
      schemaVersion: SCHEMA_VERSION,
      createdAt: now,
      updatedAt: now,
    }

    this.db.run(
      'INSERT INTO projects (id, name, slug, description, schema_version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, name, slug, description, SCHEMA_VERSION, now, now] as SqlValue[],
    )

    this.db.run('INSERT INTO project_modes (project_id, mode) VALUES (?, ?)', [id, mode])
    return project
  }

  async getProject(id: string): Promise<Project | null> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM projects WHERE id = ?', [id])
    if (result.length === 0 || result[0].values.length === 0) {
      return null
    }

    const row = result[0].values[0]
    return {
      mode: this.getProjectMode(id),
      id: row[0] as string,
      name: row[1] as string,
      slug: row[2] as string,
      description: row[3] as string,
      schemaVersion: row[4] as number,
      createdAt: row[5] as string,
      updatedAt: row[6] as string,
    }
  }

  async getProjectByPath(path: string): Promise<Project | null> {
    try {
      const data = localStorage.getItem(`wdworld_project_${path}`)
      if (!data) return null
      return JSON.parse(data) as Project
    } catch {
      return null
    }
  }

  getProjectMode(id: string): NonNullable<Project['mode']> {
    const value = this.db?.exec('SELECT mode FROM project_modes WHERE project_id = ?', [id])[0]
      ?.values[0]?.[0]
    return ['novel', 'oc', 'trpg', 'tavern'].includes(String(value))
      ? (value as NonNullable<Project['mode']>)
      : 'free'
  }

  createEntry(
    ...args: Parameters<EntryRepository['createEntry']>
  ): ReturnType<EntryRepository['createEntry']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).createEntry(...args)
  }

  getEntry(...args: Parameters<EntryRepository['getEntry']>): ReturnType<EntryRepository['getEntry']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).getEntry(...args)
  }

  updateEntry(
    ...args: Parameters<EntryRepository['updateEntry']>
  ): ReturnType<EntryRepository['updateEntry']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).updateEntry(...args)
  }

  deleteEntry(
    ...args: Parameters<EntryRepository['deleteEntry']>
  ): ReturnType<EntryRepository['deleteEntry']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).deleteEntry(...args)
  }

  listEntries(
    ...args: Parameters<EntryRepository['listEntries']>
  ): ReturnType<EntryRepository['listEntries']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).listEntries(...args)
  }

  searchEntries(
    ...args: Parameters<EntryRepository['searchEntries']>
  ): ReturnType<EntryRepository['searchEntries']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).searchEntries(...args)
  }

  createTag(
    ...args: Parameters<MetadataRepository['createTag']>
  ): ReturnType<MetadataRepository['createTag']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).createTag(...args)
  }

  getTags(...args: Parameters<MetadataRepository['getTags']>): ReturnType<MetadataRepository['getTags']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).getTags(...args)
  }

  updateTag(
    ...args: Parameters<MetadataRepository['updateTag']>
  ): ReturnType<MetadataRepository['updateTag']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).updateTag(...args)
  }

  deleteTag(
    ...args: Parameters<MetadataRepository['deleteTag']>
  ): ReturnType<MetadataRepository['deleteTag']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).deleteTag(...args)
  }

  getEntryTags(
    ...args: Parameters<MetadataRepository['getEntryTags']>
  ): ReturnType<MetadataRepository['getEntryTags']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).getEntryTags(...args)
  }

  addTagToEntry(
    ...args: Parameters<MetadataRepository['addTagToEntry']>
  ): ReturnType<MetadataRepository['addTagToEntry']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).addTagToEntry(...args)
  }

  removeTagFromEntry(
    ...args: Parameters<MetadataRepository['removeTagFromEntry']>
  ): ReturnType<MetadataRepository['removeTagFromEntry']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).removeTagFromEntry(...args)
  }

  createAlias(
    ...args: Parameters<MetadataRepository['createAlias']>
  ): ReturnType<MetadataRepository['createAlias']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).createAlias(...args)
  }

  getEntryAliases(
    ...args: Parameters<MetadataRepository['getEntryAliases']>
  ): ReturnType<MetadataRepository['getEntryAliases']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).getEntryAliases(...args)
  }

  deleteAlias(
    ...args: Parameters<MetadataRepository['deleteAlias']>
  ): ReturnType<MetadataRepository['deleteAlias']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).deleteAlias(...args)
  }

  createAsset(
    ...args: Parameters<AssetRepository['createAsset']>
  ): ReturnType<AssetRepository['createAsset']> {
    if (!this.db) throw new Error('Database not opened')
    return new AssetRepository(this.db).createAsset(...args)
  }

  getAssets(...args: Parameters<AssetRepository['getAssets']>): ReturnType<AssetRepository['getAssets']> {
    if (!this.db) throw new Error('Database not opened')
    return new AssetRepository(this.db).getAssets(...args)
  }

  deleteAsset(
    ...args: Parameters<AssetRepository['deleteAsset']>
  ): ReturnType<AssetRepository['deleteAsset']> {
    if (!this.db) throw new Error('Database not opened')
    return new AssetRepository(this.db).deleteAsset(...args)
  }

  updateEntryCoverAsset(
    ...args: Parameters<AssetRepository['updateEntryCoverAsset']>
  ): ReturnType<AssetRepository['updateEntryCoverAsset']> {
    if (!this.db) throw new Error('Database not opened')
    return new AssetRepository(this.db).updateEntryCoverAsset(...args)
  }

  searchByTag(
    ...args: Parameters<MetadataRepository['searchByTag']>
  ): ReturnType<MetadataRepository['searchByTag']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).searchByTag(...args)
  }

  searchTags(
    ...args: Parameters<MetadataRepository['searchTags']>
  ): ReturnType<MetadataRepository['searchTags']> {
    if (!this.db) throw new Error('Database not opened')
    return new MetadataRepository(this.db).searchTags(...args)
  }

  createRelation(
    ...args: Parameters<RelationRepository['createRelation']>
  ): ReturnType<RelationRepository['createRelation']> {
    if (!this.db) throw new Error('Database not opened')
    return new RelationRepository(this.db).createRelation(...args)
  }

  getRelations(
    ...args: Parameters<RelationRepository['getRelations']>
  ): ReturnType<RelationRepository['getRelations']> {
    if (!this.db) throw new Error('Database not opened')
    return new RelationRepository(this.db).getRelations(...args)
  }

  getEntryRelations(
    ...args: Parameters<RelationRepository['getEntryRelations']>
  ): ReturnType<RelationRepository['getEntryRelations']> {
    if (!this.db) throw new Error('Database not opened')
    return new RelationRepository(this.db).getEntryRelations(...args)
  }

  updateRelation(
    ...args: Parameters<RelationRepository['updateRelation']>
  ): ReturnType<RelationRepository['updateRelation']> {
    if (!this.db) throw new Error('Database not opened')
    return new RelationRepository(this.db).updateRelation(...args)
  }

  deleteRelation(
    ...args: Parameters<RelationRepository['deleteRelation']>
  ): ReturnType<RelationRepository['deleteRelation']> {
    if (!this.db) throw new Error('Database not opened')
    return new RelationRepository(this.db).deleteRelation(...args)
  }

  getBacklinks(
    ...args: Parameters<RelationRepository['getBacklinks']>
  ): ReturnType<RelationRepository['getBacklinks']> {
    if (!this.db) throw new Error('Database not opened')
    return new RelationRepository(this.db).getBacklinks(...args)
  }

  addBacklink(
    ...args: Parameters<RelationRepository['addBacklink']>
  ): ReturnType<RelationRepository['addBacklink']> {
    if (!this.db) throw new Error('Database not opened')
    return new RelationRepository(this.db).addBacklink(...args)
  }

  fullTextSearch(
    ...args: Parameters<EntryRepository['fullTextSearch']>
  ): ReturnType<EntryRepository['fullTextSearch']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).fullTextSearch(...args)
  }

  getProjectStats(
    ...args: Parameters<EntryRepository['getProjectStats']>
  ): ReturnType<EntryRepository['getProjectStats']> {
    if (!this.db) throw new Error('Database not opened')
    return new EntryRepository(this.db).getProjectStats(...args)
  }

  createAnchor(
    ...args: Parameters<MapRepository['createAnchor']>
  ): ReturnType<MapRepository['createAnchor']> {
    if (!this.db) throw new Error('Database not opened')
    return new MapRepository(this.db).createAnchor(...args)
  }

  getAnchors(...args: Parameters<MapRepository['getAnchors']>): ReturnType<MapRepository['getAnchors']> {
    if (!this.db) throw new Error('Database not opened')
    return new MapRepository(this.db).getAnchors(...args)
  }

  deleteAnchor(
    ...args: Parameters<MapRepository['deleteAnchor']>
  ): ReturnType<MapRepository['deleteAnchor']> {
    if (!this.db) throw new Error('Database not opened')
    return new MapRepository(this.db).deleteAnchor(...args)
  }

  updateEntryMapPosition(
    ...args: Parameters<MapRepository['updateEntryMapPosition']>
  ): ReturnType<MapRepository['updateEntryMapPosition']> {
    if (!this.db) throw new Error('Database not opened')
    return new MapRepository(this.db).updateEntryMapPosition(...args)
  }

  updateEntryAnchor(
    ...args: Parameters<MapRepository['updateEntryAnchor']>
  ): ReturnType<MapRepository['updateEntryAnchor']> {
    if (!this.db) throw new Error('Database not opened')
    return new MapRepository(this.db).updateEntryAnchor(...args)
  }

  getEntriesWithMapPosition(
    ...args: Parameters<MapRepository['getEntriesWithMapPosition']>
  ): ReturnType<MapRepository['getEntriesWithMapPosition']> {
    if (!this.db) throw new Error('Database not opened')
    return new MapRepository(this.db).getEntriesWithMapPosition(...args)
  }

  createTimelineEvent(
    ...args: Parameters<TimelineRepository['createTimelineEvent']>
  ): ReturnType<TimelineRepository['createTimelineEvent']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).createTimelineEvent(...args)
  }

  getTimelineEvents(
    ...args: Parameters<TimelineRepository['getTimelineEvents']>
  ): ReturnType<TimelineRepository['getTimelineEvents']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).getTimelineEvents(...args)
  }

  getAllTimelineEvents(
    ...args: Parameters<TimelineRepository['getAllTimelineEvents']>
  ): ReturnType<TimelineRepository['getAllTimelineEvents']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).getAllTimelineEvents(...args)
  }

  getTimelineLinks(
    ...args: Parameters<TimelineRepository['getTimelineLinks']>
  ): ReturnType<TimelineRepository['getTimelineLinks']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).getTimelineLinks(...args)
  }

  saveTimelineLink(
    ...args: Parameters<TimelineRepository['saveTimelineLink']>
  ): ReturnType<TimelineRepository['saveTimelineLink']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).saveTimelineLink(...args)
  }

  deleteTimelineLink(
    ...args: Parameters<TimelineRepository['deleteTimelineLink']>
  ): ReturnType<TimelineRepository['deleteTimelineLink']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).deleteTimelineLink(...args)
  }

  deleteTimelineEvent(
    ...args: Parameters<TimelineRepository['deleteTimelineEvent']>
  ): ReturnType<TimelineRepository['deleteTimelineEvent']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).deleteTimelineEvent(...args)
  }

  createTemplate(
    ...args: Parameters<TemplateRepository['createTemplate']>
  ): ReturnType<TemplateRepository['createTemplate']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).createTemplate(...args)
  }

  getTemplates(
    ...args: Parameters<TemplateRepository['getTemplates']>
  ): ReturnType<TemplateRepository['getTemplates']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).getTemplates(...args)
  }

  getTemplate(
    ...args: Parameters<TemplateRepository['getTemplate']>
  ): ReturnType<TemplateRepository['getTemplate']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).getTemplate(...args)
  }

  updateTemplate(
    ...args: Parameters<TemplateRepository['updateTemplate']>
  ): ReturnType<TemplateRepository['updateTemplate']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).updateTemplate(...args)
  }

  deleteTemplate(
    ...args: Parameters<TemplateRepository['deleteTemplate']>
  ): ReturnType<TemplateRepository['deleteTemplate']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).deleteTemplate(...args)
  }

  ensureBuiltinFieldSchemas(
    ...args: Parameters<TemplateRepository['ensureBuiltinFieldSchemas']>
  ): ReturnType<TemplateRepository['ensureBuiltinFieldSchemas']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).ensureBuiltinFieldSchemas(...args)
  }

  listFieldSchemas(
    ...args: Parameters<TemplateRepository['listFieldSchemas']>
  ): ReturnType<TemplateRepository['listFieldSchemas']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).listFieldSchemas(...args)
  }

  upsertFieldValue(
    ...args: Parameters<TemplateRepository['upsertFieldValue']>
  ): ReturnType<TemplateRepository['upsertFieldValue']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).upsertFieldValue(...args)
  }

  getEntryFieldValues(
    ...args: Parameters<TemplateRepository['getEntryFieldValues']>
  ): ReturnType<TemplateRepository['getEntryFieldValues']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).getEntryFieldValues(...args)
  }

  deleteFieldValuesForEntry(
    ...args: Parameters<TemplateRepository['deleteFieldValuesForEntry']>
  ): ReturnType<TemplateRepository['deleteFieldValuesForEntry']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).deleteFieldValuesForEntry(...args)
  }

  createCustomFieldSchema(
    ...args: Parameters<TemplateRepository['createCustomFieldSchema']>
  ): ReturnType<TemplateRepository['createCustomFieldSchema']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).createCustomFieldSchema(...args)
  }

  deleteCustomFieldSchema(
    ...args: Parameters<TemplateRepository['deleteCustomFieldSchema']>
  ): ReturnType<TemplateRepository['deleteCustomFieldSchema']> {
    if (!this.db) throw new Error('Database not opened')
    return new TemplateRepository(this.db).deleteCustomFieldSchema(...args)
  }

  createEra(
    ...args: Parameters<TimelineRepository['createEra']>
  ): ReturnType<TimelineRepository['createEra']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).createEra(...args)
  }

  getEra(...args: Parameters<TimelineRepository['getEra']>): ReturnType<TimelineRepository['getEra']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).getEra(...args)
  }

  updateEra(
    ...args: Parameters<TimelineRepository['updateEra']>
  ): ReturnType<TimelineRepository['updateEra']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).updateEra(...args)
  }

  deleteEra(
    ...args: Parameters<TimelineRepository['deleteEra']>
  ): ReturnType<TimelineRepository['deleteEra']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).deleteEra(...args)
  }

  listEras(...args: Parameters<TimelineRepository['listEras']>): ReturnType<TimelineRepository['listEras']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).listEras(...args)
  }

  buildEraTree(
    ...args: Parameters<TimelineRepository['buildEraTree']>
  ): ReturnType<TimelineRepository['buildEraTree']> {
    if (!this.db) throw new Error('Database not opened')
    return new TimelineRepository(this.db).buildEraTree(...args)
  }

  getCharacterProfile(projectId: string, id: string): CharacterProfile | null {
    if (!this.db) throw new Error('Database not opened')
    return readCharacterProfile(this.db, projectId, id)
  }

  private characterWriteTail: Promise<unknown> = Promise.resolve()

  /** 同一数据库内串行执行角色写入，版本检查必须发生在排队结束之后。 */
  saveCharacter(
    projectId: string,
    id: string | null,
    expectedRevision: number,
    fields: ProfileFields,
  ): Promise<CharacterProfile> {
    if (!this.db) return Promise.reject(new Error('Database not opened'))
    const snapshot = structuredClone(fields)
    const write = () => commitCharacter(this.db!, projectId, id, expectedRevision, snapshot)
    const result = this.characterWriteTail.then(write, write)
    this.characterWriteTail = result.catch(() => undefined)
    return result
  }

  getStudio(projectId: string): StudioDocument {
    if (!this.db) throw new Error('Database not opened')
    const rows = this.db.exec('SELECT document FROM studio_documents WHERE project_id = ?', [projectId])
    const doc = rows[0]?.values[0] ? JSON.parse(rows[0].values[0][0] as string) : emptyStudio()
    validateStudio(doc)
    return doc
  }

  async publishGeneratedSettings(
    projectId: string,
    items: { type: EntryType; title: string; content: string }[],
    save?: (ids: string[]) => void,
  ): Promise<string[]> {
    if (!this.db) throw new Error('Database not opened')
    const existing = await this.listEntries(projectId)
    this.db.run('BEGIN TRANSACTION')
    try {
      const ids: string[] = []
      for (const item of items) {
        const content = textToHtml(item.content)
        let entry = existing.find(
          (e) =>
            e.status !== 'archived' &&
            e.type === item.type &&
            e.title === item.title &&
            e.content === content,
        )
        if (!entry) {
          entry = await this.createEntry(projectId, item.type, item.title, '', content)
          await this.updateEntry(entry.id, { status: 'proposed' })
          existing.push(entry)
        }
        ids.push(entry.id)
      }
      save?.(ids)
      this.db.run('COMMIT')
      return ids
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }

  async confirmGeneratedSettings(projectId: string, ids: string[], save?: () => void) {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('BEGIN TRANSACTION')
    try {
      for (const id of new Set(ids)) {
        const entry = await this.getEntry(id)
        if (entry?.projectId === projectId && entry.status === 'proposed')
          await this.updateEntry(id, { status: 'active' })
      }
      save?.()
      this.db.run('COMMIT')
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }

  saveStudio(projectId: string, document: StudioDocument): void {
    if (!this.db) throw new Error('Database not opened')
    const current = readStudio(this.db, projectId)
    // 草稿保存无权回写正式档案；导入新项目时才接受其初始档案。
    const next = {
      ...document,
      characters: current.characters ?? document.characters,
      sessionCards: { ...document.sessionCards, ...current.sessionCards },
    }
    validateStudio(next)
    writeStudio(this.db, projectId, next)
  }

  async applyWorldImpact(
    projectId: string,
    simulationId: string,
    impactId: string,
    revert = false,
  ): Promise<StudioDocument> {
    if (!this.db) throw new Error('Database not opened')
    const doc = this.getStudio(projectId)
    const impact = doc.simulations.find((s) => s.id === simulationId)?.impacts.find((p) => p.id === impactId)
    if (!impact || impact.status !== (revert ? 'accepted' : 'pending')) throw new Error('建议已处理或不存在')
    const entry = await this.getEntry(impact.entryId)
    if (!entry || entry.projectId !== projectId) throw new Error('目标条目不存在或不属于当前世界')
    if (
      entry.title !== impact.title ||
      entry.content !== (revert ? impact.appliedContent : impact.before) ||
      entry.updatedAt !== (revert ? impact.appliedUpdatedAt : impact.beforeUpdatedAt)
    )
      throw new Error('条目在推演或确认后已修改，请重新推演，避免覆盖最新设定')
    if (!impact.content.trim()) throw new Error('建议正文不能为空')
    this.db.run('BEGIN TRANSACTION')
    try {
      await this.updateEntry(entry.id, { content: revert ? impact.before : textToHtml(impact.content) })
      if (!revert && impact.pendingEntryId && impact.pendingEntryId !== entry.id) {
        const staged = await this.getEntry(impact.pendingEntryId)
        if (staged?.projectId === projectId && staged.status === 'proposed')
          await this.updateEntry(staged.id, { status: 'archived' })
      }
      const updated = await this.getEntry(entry.id)
      impact.status = revert ? 'reverted' : 'accepted'
      if (!revert) {
        impact.appliedContent = updated!.content
        impact.appliedUpdatedAt = updated!.updatedAt
      }
      this.saveStudio(projectId, doc)
      this.db.run('COMMIT')
      return doc
    } catch (e) {
      this.db.run('ROLLBACK')
      throw e
    }
  }

  getNovel(projectId: string, idea = ''): NovelDocument {
    if (!this.db) throw new Error('Database not opened')
    const rows = this.db.exec('SELECT document FROM novel_documents WHERE project_id = ?', [projectId])
    return rows[0]?.values[0] ? JSON.parse(rows[0].values[0][0] as string) : emptyNovel(idea)
  }

  saveNovel(projectId: string, document: NovelDocument): void {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('INSERT OR REPLACE INTO novel_documents (project_id, document) VALUES (?, ?)', [
      projectId,
      JSON.stringify(document),
    ])
  }

  async confirmNovelProposal(
    projectId: string,
    document: NovelDocument,
    proposalId: string,
  ): Promise<NovelDocument> {
    if (!this.db) throw new Error('Database not opened')
    const proposal = document.proposals.find((p) => p.id === proposalId)
    if (!proposal || proposal.status !== 'pending') throw new Error('建议已处理或不存在')
    if (!proposal.title.trim() || !proposal.content.trim()) throw new Error('请填写名称与内容')
    const previous = proposal.targetEntryId ? await this.getEntry(proposal.targetEntryId) : null
    if (proposal.targetEntryId && (!previous || previous.projectId !== projectId))
      throw new Error('目标设定不存在')
    if (previous && proposal.baseContent !== previous.content)
      throw new Error('原设定已修改，请重新检查后生成建议，避免覆盖最新内容')
    const appliedContent = textToHtml(proposal.content)
    const staged = proposal.pendingEntryId ? await this.getEntry(proposal.pendingEntryId) : null
    if (staged && staged.projectId !== projectId) throw new Error('目标设定不存在')
    if (
      !previous &&
      staged &&
      (staged.content !== (proposal.pendingBaseContent ?? appliedContent) ||
        (staged.status !== 'proposed' && staged.content !== appliedContent))
    )
      throw new Error('原设定已修改，请重新检查后生成建议，避免覆盖最新内容')
    this.db.run('BEGIN TRANSACTION')
    try {
      let id = previous?.id
      if (previous) await this.updateEntry(previous.id, { content: appliedContent })
      else if (staged) {
        id = staged.id
        await this.updateEntry(id, { title: proposal.title, content: appliedContent, status: 'active' })
      } else id = (await this.createEntry(projectId, proposal.type, proposal.title, '', appliedContent)).id
      if (previous && staged && staged.id !== previous.id && staged.status === 'proposed')
        await this.updateEntry(staged.id, { status: 'archived' })
      const next = {
        ...document,
        proposals: document.proposals.map((p) =>
          p.id === proposalId
            ? {
                ...p,
                status: 'accepted' as const,
                appliedEntryId: id,
                previousContent: previous?.content,
                appliedContent,
              }
            : p,
        ),
      }
      this.saveNovel(projectId, next)
      this.db.run('COMMIT')
      return next
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }

  async revertNovelProposal(
    projectId: string,
    document: NovelDocument,
    proposalId: string,
  ): Promise<NovelDocument> {
    if (!this.db) throw new Error('Database not opened')
    const proposal = document.proposals.find((p) => p.id === proposalId)
    if (
      !proposal ||
      proposal.status !== 'accepted' ||
      !proposal.targetEntryId ||
      proposal.appliedEntryId !== proposal.targetEntryId ||
      typeof proposal.previousContent !== 'string' ||
      typeof proposal.appliedContent !== 'string'
    )
      throw new Error('只有已确认的现有设定更新可以撤销')
    const entry = await this.getEntry(proposal.appliedEntryId)
    if (!entry || entry.projectId !== projectId) throw new Error('目标设定不存在')
    if (entry.content !== proposal.appliedContent)
      throw new Error('设定在确认后已修改，无法直接撤销；请对照原设定手动编辑')
    this.db.run('BEGIN TRANSACTION')
    try {
      await this.updateEntry(entry.id, { content: proposal.previousContent })
      const next: NovelDocument = {
        ...document,
        proposals: document.proposals.map((p) => (p.id === proposalId ? { ...p, status: 'reverted' } : p)),
      }
      this.saveNovel(projectId, next)
      this.db.run('COMMIT')
      return next
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }

  private captureAssetData(projectId: string): void {
    if (!this.db) throw new Error('Database not opened')
    const rows = this.db.exec('SELECT id, relative_path FROM assets WHERE project_id = ?', [projectId])
    for (const [id, relativePath] of rows[0]?.values ?? []) {
      const data =
        cachedAssetData(String(relativePath)) ||
        localStorage.getItem('wdworld_asset_' + relativePath) ||
        localStorage.getItem('wdworld_asset_' + id)
      if (data)
        this.db.run('INSERT OR REPLACE INTO asset_data (asset_id, data_url) VALUES (?, ?)', [id, data])
    }
  }

  async exportDatabase(): Promise<Uint8Array> {
    if (!this.db) throw new Error('Database not opened')
    const projects = this.db.exec('SELECT id FROM projects')
    for (const [id] of projects[0]?.values ?? []) this.captureAssetData(String(id))
    return this.db.export()
  }

  async importDatabase(data: Uint8Array): Promise<void> {
    const SQL = await getSqlJs()
    if (this.db) this.db.close()
    this.db = new SQL.Database(data)
    await this.init()
  }

  async exportProjectJSON(projectId: string): Promise<string> {
    if (!this.db) throw new Error('Database not opened')

    const projectResult = this.db.exec('SELECT * FROM projects WHERE id = ?', [projectId])
    if (projectResult.length === 0 || projectResult[0].values.length === 0) {
      throw new Error('Project not found')
    }

    const projectRow = projectResult[0].values[0]
    const project = {
      mode: this.getProjectMode(projectId),
      id: projectRow[0] as string,
      name: projectRow[1] as string,
      slug: projectRow[2] as string,
      description: projectRow[3] as string,
      schemaVersion: projectRow[4] as number,
      createdAt: projectRow[5] as string,
      updatedAt: projectRow[6] as string,
    }

    const selectAll = (sql: string, params: SqlValue[] = []): any[] => {
      const result = this.db!.exec(sql, params)
      if (result.length === 0) return []
      const columns = result[0].columns
      return result[0].values.map((row) => {
        const obj: any = {}
        columns.forEach((col, i) => {
          obj[col] = row[i]
        })
        return obj
      })
    }

    const entries = selectAll('SELECT * FROM entries WHERE project_id = ?', [projectId])
    const entryIds = entries.map((e: any) => e.id)

    const entryAliasesMap: Record<string, any[]> = {}
    if (entryIds.length > 0) {
      const placeholders = entryIds.map(() => '?').join(',')
      const allAliases = selectAll(
        `SELECT * FROM entry_aliases WHERE entry_id IN (${placeholders})`,
        entryIds,
      )
      for (const alias of allAliases) {
        if (!entryAliasesMap[alias.entry_id]) entryAliasesMap[alias.entry_id] = []
        entryAliasesMap[alias.entry_id].push(alias)
      }
    }

    const entryTagsMap: Record<string, any[]> = {}
    if (entryIds.length > 0) {
      const placeholders = entryIds.map(() => '?').join(',')
      const allEntryTags = selectAll(`SELECT * FROM entry_tags WHERE entry_id IN (${placeholders})`, entryIds)
      for (const et of allEntryTags) {
        if (!entryTagsMap[et.entry_id]) entryTagsMap[et.entry_id] = []
        entryTagsMap[et.entry_id].push(et)
      }
    }

    const entryTimelineMap: Record<string, any[]> = {}
    if (entryIds.length > 0) {
      const placeholders = entryIds.map(() => '?').join(',')
      const allTimeline = selectAll(
        `SELECT * FROM timeline_events WHERE entry_id IN (${placeholders})`,
        entryIds,
      )
      for (const t of allTimeline) {
        if (!entryTimelineMap[t.entry_id]) entryTimelineMap[t.entry_id] = []
        entryTimelineMap[t.entry_id].push(t)
      }
    }

    const entryAnchorsMap: Record<string, any[]> = {}
    if (entryIds.length > 0) {
      const placeholders = entryIds.map(() => '?').join(',')
      const allAnchors = selectAll(`SELECT * FROM anchors WHERE entry_id IN (${placeholders})`, entryIds)
      for (const a of allAnchors) {
        if (!entryAnchorsMap[a.entry_id]) entryAnchorsMap[a.entry_id] = []
        entryAnchorsMap[a.entry_id].push(a)
      }
    }

    const entryFieldValuesMap: Record<string, any[]> = {}
    let customFieldValues: any[] = []
    try {
      if (entryIds.length > 0) {
        const placeholders = entryIds.map(() => '?').join(',')
        customFieldValues = selectAll(
          `SELECT * FROM custom_field_values WHERE entry_id IN (${placeholders})`,
          entryIds,
        )
        for (const fv of customFieldValues) {
          if (!entryFieldValuesMap[fv.entry_id]) entryFieldValuesMap[fv.entry_id] = []
          entryFieldValuesMap[fv.entry_id].push(fv)
        }
      }
    } catch {
      customFieldValues = []
    }

    const entriesWithRelated = entries.map((e: any) => ({
      ...e,
      aliases: entryAliasesMap[e.id] || [],
      tags: entryTagsMap[e.id] || [],
      timeline_events: entryTimelineMap[e.id] || [],
      anchors: entryAnchorsMap[e.id] || [],
      fieldValues: entryFieldValuesMap[e.id] || [],
    }))

    const tags = selectAll('SELECT * FROM tags WHERE project_id = ?', [projectId])
    const entryTags = selectAll(
      'SELECT et.* FROM entry_tags et JOIN entries e ON et.entry_id = e.id WHERE e.project_id = ?',
      [projectId],
    )
    const relations = selectAll('SELECT * FROM relations WHERE project_id = ?', [projectId])
    const backlinks = selectAll('SELECT * FROM backlinks WHERE project_id = ?', [projectId])
    const anchors = selectAll(
      'SELECT a.* FROM anchors a JOIN entries e ON a.entry_id = e.id WHERE e.project_id = ?',
      [projectId],
    )
    const timelineEvents = selectAll(
      'SELECT te.* FROM timeline_events te JOIN entries e ON te.entry_id = e.id WHERE e.project_id = ?',
      [projectId],
    )
    this.captureAssetData(projectId)
    const assets = selectAll(
      'SELECT a.*, d.data_url FROM assets a LEFT JOIN asset_data d ON d.asset_id = a.id WHERE a.project_id = ?',
      [projectId],
    )
    const templates = selectAll('SELECT * FROM templates WHERE project_id = ?', [projectId])

    let customFieldSchemas: any[] = []
    try {
      customFieldSchemas = selectAll(
        'SELECT * FROM custom_field_schemas WHERE project_id = ? AND is_builtin = 0',
        [projectId],
      )
    } catch {
      customFieldSchemas = []
    }

    let eras: any[] = []
    try {
      eras = selectAll('SELECT * FROM eras WHERE project_id = ?', [projectId])
    } catch {
      eras = []
    }

    const exportData = {
      _schemaVersion: SCHEMA_VERSION,
      novel: this.getNovel(projectId),
      studio: this.getStudio(projectId),
      templates,
      _exportedAt: new Date().toISOString(),
      project,
      entries: entriesWithRelated,
      tags,
      entry_tags: entryTags,
      relations,
      backlinks,
      anchors,
      timeline_events: timelineEvents,
      timeline_links: this.getTimelineLinks(projectId),
      assets,
      custom_field_schemas: customFieldSchemas,
      custom_field_values: customFieldValues,
      eras,
    }

    return JSON.stringify(exportData, null, 2)
  }

  async importProjectJSON(jsonString: string, options?: { nameSuffix?: string }): Promise<Project> {
    if (!this.db) throw new Error('Database not opened')

    const data = JSON.parse(jsonString)
    if (!data || !data.project || typeof data.project.name !== 'string' || !Array.isArray(data.entries))
      throw new Error('无效的项目备份')

    if (!data._schemaVersion || data._schemaVersion > SCHEMA_VERSION) {
      throw new Error(`不支持的备份版本：${data._schemaVersion}，当前支持最高版本：${SCHEMA_VERSION}`)
    }

    const newProjectId = generateId('proj')
    const now = getNow()
    const nameSuffix = options?.nameSuffix || ' (副本)'
    const originalProject = data.project
    const newProjectName = originalProject.name + nameSuffix
    const newProjectSlug = generateSlug(newProjectName) + '-' + newProjectId

    const idMapping: Record<string, string> = {}

    const genNewId = (oldId: string, prefix: string) => {
      if (!idMapping[oldId]) {
        idMapping[oldId] = generateId(prefix)
      }
      return idMapping[oldId]
    }

    // Allocate IDs before resolving cross-references, including nested legacy records.
    for (const key of [
      'entries',
      'tags',
      'assets',
      'anchors',
      'timeline_events',
      'custom_field_schemas',
      'eras',
      'templates',
    ]) {
      for (const row of data[key] || []) genNewId(row.id, key.slice(0, 3))
    }
    for (const entry of data.entries) {
      for (const row of entry.anchors || []) genNewId(row.id, 'anc')
      for (const row of entry.timeline_events || []) genNewId(row.id, 'tim')
    }
    this.db.run('BEGIN TRANSACTION')
    this.db.run('PRAGMA defer_foreign_keys = ON')
    try {
      const newProject: Project = {
        id: newProjectId,
        name: newProjectName,
        slug: newProjectSlug,
        description: originalProject.description || '',
        schemaVersion: SCHEMA_VERSION,
        createdAt: now,
        updatedAt: now,
      }

      this.db.run(
        'INSERT INTO projects (id, name, slug, description, schema_version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          newProjectId,
          newProjectName,
          newProjectSlug,
          originalProject.description || '',
          SCHEMA_VERSION,
          now,
          now,
        ] as SqlValue[],
      )

      this.db.run('INSERT INTO project_modes (project_id, mode) VALUES (?, ?)', [
        newProjectId,
        ['novel', 'oc', 'trpg', 'tavern'].includes(originalProject.mode) ? originalProject.mode : 'free',
      ])
      newProject.mode = this.getProjectMode(newProjectId)
      for (const tag of data.tags || []) {
        const newTagId = genNewId(tag.id, 'tag')
        this.db.run('INSERT INTO tags (id, project_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)', [
          newTagId,
          newProjectId,
          tag.name,
          tag.color || null,
          tag.created_at || now,
        ] as SqlValue[])
      }

      for (const entry of data.entries || []) {
        const newEntryId = genNewId(entry.id, (entry.type || 'ent').slice(0, 3))
        this.db.run(
          `INSERT INTO entries (id, project_id, type, title, slug, summary, content, status, visibility, region,
          condition, occupants, cover_asset_id, map_position_x, map_position_y, anchor_id, created_at, updated_at, archived_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newEntryId,
            newProjectId,
            entry.type,
            entry.title,
            entry.slug || generateSlug(entry.title),
            entry.summary || '',
            entry.content || '',
            entry.status || 'draft',
            entry.visibility || 'private',
            entry.region || '',
            entry.condition || '',
            entry.occupants || '',
            entry.cover_asset_id ? idMapping[entry.cover_asset_id] || null : null,
            entry.map_position_x,
            entry.map_position_y,
            entry.anchor_id ? idMapping[entry.anchor_id] || null : null,
            entry.created_at || now,
            entry.updated_at || now,
            entry.archived_at || null,
          ] as SqlValue[],
        )

        for (const alias of entry.aliases || []) {
          const newAliasId = generateId('als')
          this.db.run(
            'INSERT INTO entry_aliases (id, entry_id, value, normalized_value) VALUES (?, ?, ?, ?)',
            [
              newAliasId,
              newEntryId,
              alias.value,
              alias.normalized_value || (alias.value as string).toLowerCase().trim(),
            ] as SqlValue[],
          )
        }
      }

      for (const entry of data.entries || []) {
        const newEntryId = idMapping[entry.id]
        for (const et of entry.tags || []) {
          const newTagId = idMapping[et.tag_id]
          if (newTagId) {
            this.db.run('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)', [
              newEntryId,
              newTagId,
            ] as SqlValue[])
          }
        }
      }

      for (const et of data.entry_tags || []) {
        const newEntryId = idMapping[et.entry_id]
        const newTagId = idMapping[et.tag_id]
        if (newEntryId && newTagId) {
          this.db.run('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)', [
            newEntryId,
            newTagId,
          ] as SqlValue[])
        }
      }

      for (const entry of data.entries || []) {
        const newEntryId = idMapping[entry.id]
        for (const anchor of entry.anchors || []) {
          const newAnchorId = genNewId(anchor.id, 'anc')
          this.db.run(
            'INSERT INTO anchors (id, entry_id, label, x, y, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              newAnchorId,
              newEntryId,
              anchor.label,
              anchor.x,
              anchor.y,
              anchor.notes || '',
              anchor.created_at || now,
            ] as SqlValue[],
          )
        }
      }

      for (const anchor of data.anchors || []) {
        if (!this.db.exec('SELECT id FROM anchors WHERE id = ?', [idMapping[anchor.id]])[0]?.values.length) {
          const newEntryId = idMapping[anchor.entry_id]
          if (newEntryId) {
            const newAnchorId = genNewId(anchor.id, 'anc')
            this.db.run(
              'INSERT INTO anchors (id, entry_id, label, x, y, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [
                newAnchorId,
                newEntryId,
                anchor.label,
                anchor.x,
                anchor.y,
                anchor.notes || '',
                anchor.created_at || now,
              ] as SqlValue[],
            )
          }
        }
      }

      for (const entry of data.entries || []) {
        const newEntryId = idMapping[entry.id]
        for (const te of entry.timeline_events || []) {
          const newTeId = genNewId(te.id, 't')
          this.db.run(
            'INSERT INTO timeline_events (id, entry_id, point_label, title, sort_value, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              newTeId,
              newEntryId,
              te.point_label || '',
              te.title,
              te.sort_value,
              te.description || '',
              te.created_at || now,
            ] as SqlValue[],
          )
        }
      }

      for (const te of data.timeline_events || []) {
        if (
          !this.db.exec('SELECT id FROM timeline_events WHERE id = ?', [idMapping[te.id]])[0]?.values.length
        ) {
          const newEntryId = idMapping[te.entry_id]
          if (newEntryId) {
            const newTeId = genNewId(te.id, 't')
            this.db.run(
              'INSERT INTO timeline_events (id, entry_id, point_label, title, sort_value, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [
                newTeId,
                newEntryId,
                te.point_label || '',
                te.title,
                te.sort_value,
                te.description || '',
                te.created_at || now,
              ] as SqlValue[],
            )
          }
        }
      }

      for (const link of data.timeline_links || []) {
        this.saveTimelineLink(newProjectId, idMapping[link.sourceId], idMapping[link.targetId], link.label)
      }

      for (const entry of data.entries || []) {
        const newEntryId = idMapping[entry.id]
        for (const fv of entry.fieldValues || []) {
          const newFieldId = idMapping[fv.field_id] || fv.field_id
          this.db.run(
            'INSERT OR IGNORE INTO custom_field_values (entry_id, field_id, value_text, updated_at) VALUES (?, ?, ?, ?)',
            [newEntryId, newFieldId, fv.value_text || '', fv.updated_at || now] as SqlValue[],
          )
        }
      }

      for (const fv of data.custom_field_values || []) {
        const newEntryId = idMapping[fv.entry_id]
        if (newEntryId) {
          const newFieldId = idMapping[fv.field_id] || fv.field_id
          this.db.run(
            'INSERT OR IGNORE INTO custom_field_values (entry_id, field_id, value_text, updated_at) VALUES (?, ?, ?, ?)',
            [newEntryId, newFieldId, fv.value_text || '', fv.updated_at || now] as SqlValue[],
          )
        }
      }

      for (const relation of data.relations || []) {
        const newRelId = genNewId(relation.id, 'rel')
        const newSourceId = idMapping[relation.source_entry_id]
        const newTargetId = idMapping[relation.target_entry_id]
        if (newSourceId && newTargetId) {
          this.db.run(
            'INSERT INTO relations (id, project_id, source_entry_id, target_entry_id, type, direction, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              newRelId,
              newProjectId,
              newSourceId,
              newTargetId,
              relation.type,
              relation.direction || 'directed',
              relation.note || '',
              relation.created_at || now,
              relation.updated_at || now,
            ] as SqlValue[],
          )
        }
      }

      for (const bl of data.backlinks || []) {
        const newBlId = genNewId(bl.id, 'bl')
        const newSourceId = idMapping[bl.source_entry_id]
        const newTargetId = idMapping[bl.target_entry_id]
        if (newSourceId && newTargetId) {
          this.db.run(
            'INSERT OR IGNORE INTO backlinks (id, project_id, source_entry_id, target_entry_id, link_text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            [
              newBlId,
              newProjectId,
              newSourceId,
              newTargetId,
              bl.link_text || '',
              bl.created_at || now,
            ] as SqlValue[],
          )
        }
      }

      for (const asset of data.assets || []) {
        const newAssetId = genNewId(asset.id, 'ast')
        this.db.run(
          'INSERT INTO assets (id, project_id, kind, filename, relative_path, mime_type, size, checksum, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            newAssetId,
            newProjectId,
            asset.kind,
            asset.filename,
            asset.relative_path,
            asset.mime_type,
            asset.size,
            asset.checksum || null,
            asset.created_at || now,
          ] as SqlValue[],
        )
      }

      for (const asset of data.assets || []) {
        if (typeof asset.data_url === 'string')
          this.db.run('INSERT INTO asset_data (asset_id, data_url) VALUES (?, ?)', [
            idMapping[asset.id],
            asset.data_url,
          ])
      }

      for (const schema of data.custom_field_schemas || []) {
        try {
          const newSchemaId = genNewId(schema.id, 'cfs')
          this.db.run(
            `INSERT INTO custom_field_schemas (id, project_id, key, label, type, entry_type, required, options, placeholder, default_value, sort_order, group_label, is_builtin, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              newSchemaId,
              newProjectId,
              schema.key,
              schema.label,
              schema.type,
              schema.entry_type || null,
              schema.required || 0,
              schema.options || '[]',
              schema.placeholder || '',
              schema.default_value || null,
              schema.sort_order || 0,
              schema.group_label || '',
              schema.is_builtin || 0,
              schema.created_at || now,
            ] as SqlValue[],
          )
        } catch (error) {
          throw error
        }
      }

      for (const era of data.eras || []) {
        try {
          const newEraId = genNewId(era.id, 'era')
          const newParentId = era.parent_id ? idMapping[era.parent_id] || null : null
          this.db.run(
            `INSERT INTO eras (id, project_id, parent_id, name, short_name, start_sort_value, end_sort_value, description, color, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              newEraId,
              newProjectId,
              newParentId,
              era.name,
              era.short_name || '',
              era.start_sort_value,
              era.end_sort_value,
              era.description || '',
              era.color || '#6366f1',
              era.created_at || now,
            ] as SqlValue[],
          )
        } catch (error) {
          throw error
        }
      }

      for (const template of data.templates || []) {
        this.db.run(
          'INSERT INTO templates (id, project_id, name, type, description, content, tags, aliases, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            idMapping[template.id],
            newProjectId,
            template.name,
            template.type,
            template.description || '',
            template.content || '',
            template.tags || '[]',
            template.aliases || '[]',
            template.created_at || now,
            template.updated_at || now,
          ],
        )
      }
      if (data.studio) {
        validateStudio(data.studio)
        this.saveStudio(newProjectId, remapStudio(data.studio, idMapping))
      }
      if (data.novel) {
        const novel = data.novel as NovelDocument
        validateNovel(novel)
        if (
          novel.version !== 1 ||
          !Array.isArray(novel.chapters) ||
          !Array.isArray(novel.snapshots) ||
          !Array.isArray(novel.generations) ||
          !Array.isArray(novel.proposals) ||
          !Array.isArray(novel.issues)
        )
          throw new Error('小说备份格式无效')
        const remap = (content: {
          chapters: NovelDocument['chapters']
          proposals: NovelDocument['proposals']
        }) => {
          content.chapters.forEach((c) => {
            c.entryIds = c.entryIds.map((id) => idMapping[id]).filter(Boolean)
          })
          content.proposals.forEach((p) => {
            if (p.pendingEntryId) p.pendingEntryId = idMapping[p.pendingEntryId]
            if (p.targetEntryId) p.targetEntryId = idMapping[p.targetEntryId]
            if (p.appliedEntryId) p.appliedEntryId = idMapping[p.appliedEntryId]
          })
        }
        remap(novel)
        novel.snapshots.forEach((s) => remap(s.data))
        novel.generations = novel.generations.map((g) => ({
          ...g,
          status: g.status === 'ready' ? 'discarded' : g.status,
          worldEntryIds: g.worldEntryIds?.map((id) => idMapping[id]).filter(Boolean),
        }))
        this.saveNovel(newProjectId, novel)
      }
      await this.ensureBuiltinFieldSchemas(newProjectId)
      this.db.run('COMMIT')
      return newProject
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }
}

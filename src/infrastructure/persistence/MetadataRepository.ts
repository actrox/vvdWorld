import { SqlValue } from 'sql.js'
import { Entry, Tag, Alias, EntryType, EntryStatus, EntryVisibility } from '@/types'
import { generateId, getNow } from '@/lib/utils'
import type { Database as RepositorySql } from 'sql.js'
/** MetadataRepository 仅负责本组世界数据的 SQL 读写。 */
export class MetadataRepository {
  constructor(private db: RepositorySql) {}
  async createTag(projectId: string, name: string, color?: string): Promise<Tag> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('tag')
    const now = getNow()

    const tag: Tag = {
      id,
      projectId,
      name,
      color: color || null,
      createdAt: now,
    }

    this.db.run('INSERT INTO tags (id, project_id, name, color, created_at) VALUES (?, ?, ?, ?, ?)', [
      id,
      projectId,
      name,
      color || null,
      now,
    ] as SqlValue[])

    return tag
  }
  async getTags(projectId: string): Promise<Tag[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM tags WHERE project_id = ? ORDER BY name', [projectId])
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      name: row[2] as string,
      color: row[3] as string | null,
      createdAt: row[4] as string,
    }))
  }
  async updateTag(id: string, name: string, color?: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('UPDATE tags SET name = ?, color = ? WHERE id = ?', [name, color || null, id] as SqlValue[])
  }
  async deleteTag(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('BEGIN TRANSACTION')
    try {
      this.db.run('DELETE FROM entry_tags WHERE tag_id = ?', [id])
      this.db.run('DELETE FROM tags WHERE id = ?', [id])
      this.db.run('COMMIT')
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }
  async getEntryTags(entryId: string): Promise<Tag[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec(
      `SELECT t.* FROM tags t JOIN entry_tags et ON t.id = et.tag_id WHERE et.entry_id = ? ORDER BY t.name`,
      [entryId],
    )
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      name: row[2] as string,
      color: row[3] as string | null,
      createdAt: row[4] as string,
    }))
  }
  async addTagToEntry(entryId: string, tagId: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('INSERT OR IGNORE INTO entry_tags (entry_id, tag_id) VALUES (?, ?)', [
      entryId,
      tagId,
    ] as SqlValue[])
  }
  async removeTagFromEntry(entryId: string, tagId: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('DELETE FROM entry_tags WHERE entry_id = ? AND tag_id = ?', [entryId, tagId])
  }
  async createAlias(entryId: string, value: string): Promise<Alias> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('als')
    const normalizedValue = value.toLowerCase().trim()

    const alias: Alias = {
      id,
      entryId,
      value,
      normalizedValue,
    }

    this.db.run('INSERT INTO entry_aliases (id, entry_id, value, normalized_value) VALUES (?, ?, ?, ?)', [
      id,
      entryId,
      value,
      normalizedValue,
    ] as SqlValue[])

    return alias
  }
  async getEntryAliases(entryId: string): Promise<Alias[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM entry_aliases WHERE entry_id = ? ORDER BY normalized_value', [
      entryId,
    ])
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      entryId: row[1] as string,
      value: row[2] as string,
      normalizedValue: row[3] as string,
    }))
  }
  async deleteAlias(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('DELETE FROM entry_aliases WHERE id = ?', [id])
  }
  async searchByTag(projectId: string, tagId: string): Promise<Entry[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec(
      `SELECT e.* FROM entries e JOIN entry_tags et ON e.id = et.entry_id WHERE e.project_id = ? AND et.tag_id = ? ORDER BY e.updated_at DESC`,
      [projectId, tagId] as SqlValue[],
    )
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      type: row[2] as EntryType,
      title: row[3] as string,
      slug: row[4] as string,
      summary: row[5] as string,
      content: row[6] as string,
      status: row[7] as EntryStatus,
      visibility: row[8] as EntryVisibility,
      region: row[9] as string,
      condition: row[10] as string,
      occupants: row[11] as string,
      coverAssetId: row[12] as string | null,
      mapPositionX: row[13] as number | null,
      mapPositionY: row[14] as number | null,
      anchorId: row[15] as string | null,
      createdAt: row[16] as string,
      updatedAt: row[17] as string,
      archivedAt: row[18] as string | null,
    }))
  }
  async searchTags(projectId: string, query: string): Promise<Tag[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM tags WHERE project_id = ? AND name LIKE ? ORDER BY name', [
      projectId,
      `%${query}%`,
    ] as SqlValue[])
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      name: row[2] as string,
      color: row[3] as string | null,
      createdAt: row[4] as string,
    }))
  }
}

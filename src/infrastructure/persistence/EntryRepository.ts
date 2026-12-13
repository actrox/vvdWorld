import {
  readStudio,
  writeStudio,
  updateCharacterFields,
} from '@/infrastructure/persistence/characterRepository'
import { SqlValue } from 'sql.js'
import { Entry, EntryType, EntryStatus, EntryVisibility } from '@/types'
import { generateId, generateSlug, getNow } from '@/lib/utils'
import type { Database as RepositorySql } from 'sql.js'
/** EntryRepository 仅负责本组世界数据的 SQL 读写。 */
export class EntryRepository {
  constructor(private db: RepositorySql) {}
  async createEntry(
    projectId: string,
    type: EntryType,
    title: string,
    summary: string = '',
    content: string = '',
  ): Promise<Entry> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId(type.slice(0, 3))
    const baseSlug = generateSlug(title)
    let slug = baseSlug
    let suffix = 2
    while (
      this.db.exec('SELECT id FROM entries WHERE project_id = ? AND slug = ?', [projectId, slug])[0]?.values
        .length
    )
      slug = `${baseSlug}-${suffix++}`
    const now = getNow()

    const entry: Entry = {
      id,
      projectId,
      type,
      title,
      slug,
      summary,
      content,
      status: 'draft',
      visibility: 'private',
      region: '',
      condition: '',
      occupants: '',
      coverAssetId: null,
      mapPositionX: null,
      mapPositionY: null,
      anchorId: null,
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    }

    this.db.run(
      `INSERT INTO entries (id, project_id, type, title, slug, summary, content, status, visibility, region,
        condition, occupants, cover_asset_id, map_position_x, map_position_y, anchor_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        projectId,
        type,
        title,
        slug,
        summary,
        content,
        'draft',
        'private',
        '',
        '',
        '',
        null,
        null,
        null,
        null,
        now,
        now,
      ] as SqlValue[],
    )

    return entry
  }
  async getEntry(id: string): Promise<Entry | null> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM entries WHERE id = ?', [id])
    if (result.length === 0 || result[0].values.length === 0) {
      return null
    }

    const row = result[0].values[0]
    return {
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
    }
  }
  async updateEntry(
    id: string,
    updates: Partial<
      Pick<
        Entry,
        'title' | 'summary' | 'content' | 'status' | 'visibility' | 'region' | 'condition' | 'occupants'
      >
    >,
  ): Promise<void> {
    if (!this.db) throw new Error('Database not opened')

    const now = getNow()
    const fields: string[] = []
    const values: SqlValue[] = []

    if (updates.title !== undefined) {
      fields.push('title = ?')
      values.push(updates.title)
      const current = await this.getEntry(id)
      if (current && updates.title !== current.title) {
        const baseSlug = generateSlug(updates.title)
        let slug = baseSlug
        let suffix = 2
        while (
          this.db.exec('SELECT id FROM entries WHERE project_id = ? AND slug = ? AND id != ?', [
            current.projectId,
            slug,
            id,
          ])[0]?.values.length
        )
          slug = `${baseSlug}-${suffix++}`
        fields.push('slug = ?')
        values.push(slug)
      }
    }
    if (updates.summary !== undefined) {
      fields.push('summary = ?')
      values.push(updates.summary)
    }
    if (updates.content !== undefined) {
      fields.push('content = ?')
      values.push(updates.content)
    }
    if (updates.status !== undefined) {
      fields.push('status = ?')
      values.push(updates.status)
    }
    if (updates.visibility !== undefined) {
      fields.push('visibility = ?')
      values.push(updates.visibility)
    }
    if (updates.region !== undefined) {
      fields.push('region = ?')
      values.push(updates.region)
    }
    if (updates.condition !== undefined) {
      fields.push('condition = ?')
      values.push(updates.condition)
    }
    if (updates.occupants !== undefined) {
      fields.push('occupants = ?')
      values.push(updates.occupants)
    }

    fields.push('updated_at = ?')
    values.push(now)
    values.push(id)

    this.db.run('SAVEPOINT update_entry')
    try {
      updateCharacterFields(this.db, id, {
        ...(updates.title !== undefined ? { name: updates.title } : {}),
        ...(updates.summary !== undefined ? { concept: updates.summary } : {}),
      })
      this.db.run(`UPDATE entries SET ${fields.join(', ')} WHERE id = ?`, values)
      this.db.run('RELEASE update_entry')
    } catch (error) {
      this.db.run('ROLLBACK TO update_entry')
      this.db.run('RELEASE update_entry')
      throw error
    }
  }
  async deleteEntry(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('BEGIN TRANSACTION')
    try {
      this.db.run('DELETE FROM custom_field_values WHERE entry_id = ?', [id])
      this.db.run('DELETE FROM entry_tags WHERE entry_id = ?', [id])
      this.db.run('DELETE FROM entry_aliases WHERE entry_id = ?', [id])
      this.db.run(
        'UPDATE entries SET anchor_id = NULL WHERE anchor_id IN (SELECT id FROM anchors WHERE entry_id = ?)',
        [id],
      )
      this.db.run('DELETE FROM anchors WHERE entry_id = ?', [id])
      this.db.run('DELETE FROM timeline_events WHERE entry_id = ?', [id])
      this.db.run('DELETE FROM relations WHERE source_entry_id = ? OR target_entry_id = ?', [id, id])
      this.db.run('DELETE FROM backlinks WHERE source_entry_id = ? OR target_entry_id = ?', [id, id])
      const owner = this.db.exec('SELECT project_id FROM entries WHERE id = ?', [id])[0]?.values[0]?.[0]
      if (owner) {
        const doc = readStudio(this.db, String(owner))
        if (doc.characters?.[id]) {
          delete doc.characters[id]
          writeStudio(this.db, String(owner), doc)
        }
      }
      this.db.run('DELETE FROM entries WHERE id = ?', [id])
      this.db.run('COMMIT')
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }
  async listEntries(projectId: string, type?: EntryType): Promise<Entry[]> {
    if (!this.db) throw new Error('Database not opened')

    const query = type
      ? 'SELECT * FROM entries WHERE project_id = ? AND type = ? ORDER BY updated_at DESC'
      : 'SELECT * FROM entries WHERE project_id = ? ORDER BY updated_at DESC'

    const result = this.db.exec(query, type ? [projectId, type] : [projectId])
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
  async searchEntries(projectId: string, query: string): Promise<Entry[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec(
      `SELECT * FROM entries WHERE project_id = ? AND
        (title LIKE ? OR summary LIKE ? OR content LIKE ?)
        ORDER BY updated_at DESC`,
      [projectId, `%${query}%`, `%${query}%`, `%${query}%`] as SqlValue[],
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
  async fullTextSearch(projectId: string, query: string): Promise<Entry[]> {
    if (!this.db) throw new Error('Database not opened')

    try {
      const result = this.db.exec(
        `SELECT e.* FROM entries e WHERE e.project_id = ? AND
          (e.title LIKE ? OR e.summary LIKE ? OR e.content LIKE ?)
          ORDER BY
            CASE WHEN e.title LIKE ? THEN 1 ELSE 2 END,
            e.updated_at DESC`,
        [projectId, `%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`] as SqlValue[],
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
    } catch {
      return this.searchEntries(projectId, query)
    }
  }
  async getProjectStats(projectId: string): Promise<{ entryCount: number }> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT COUNT(*) as count FROM entries WHERE project_id = ?', [projectId])
    if (result.length === 0 || result[0].values.length === 0) {
      return { entryCount: 0 }
    }

    return { entryCount: result[0].values[0][0] as number }
  }
}

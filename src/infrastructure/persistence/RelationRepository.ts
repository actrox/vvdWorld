import { SqlValue } from 'sql.js'
import { Entry, Relation, EntryType, EntryStatus, EntryVisibility } from '@/types'
import { generateId, getNow } from '@/lib/utils'
import type { Database as RepositorySql } from 'sql.js'
/** RelationRepository 仅负责本组世界数据的 SQL 读写。 */
export class RelationRepository {
  constructor(private db: RepositorySql) {}
  async createRelation(
    projectId: string,
    sourceEntryId: string,
    targetEntryId: string,
    type: string,
    note: string = '',
  ): Promise<Relation> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('rel')
    const now = getNow()

    const relation: Relation = {
      id,
      projectId,
      sourceEntryId,
      targetEntryId,
      type,
      direction: 'directed',
      note,
      createdAt: now,
      updatedAt: now,
    }

    this.db.run(
      'INSERT INTO relations (id, project_id, source_entry_id, target_entry_id, type, direction, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, projectId, sourceEntryId, targetEntryId, type, 'directed', note, now, now] as SqlValue[],
    )

    return relation
  }
  async getRelations(projectId: string): Promise<Relation[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM relations WHERE project_id = ? ORDER BY created_at DESC', [
      projectId,
    ])
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      sourceEntryId: row[2] as string,
      targetEntryId: row[3] as string,
      type: row[4] as string,
      direction: row[5] as 'directed' | 'bidirectional',
      note: row[6] as string,
      createdAt: row[7] as string,
      updatedAt: row[8] as string,
    }))
  }
  async getEntryRelations(entryId: string): Promise<Relation[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec(
      'SELECT * FROM relations WHERE source_entry_id = ? OR target_entry_id = ? ORDER BY created_at DESC',
      [entryId, entryId],
    )
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      sourceEntryId: row[2] as string,
      targetEntryId: row[3] as string,
      type: row[4] as string,
      direction: row[5] as 'directed' | 'bidirectional',
      note: row[6] as string,
      createdAt: row[7] as string,
      updatedAt: row[8] as string,
    }))
  }
  async updateRelation(
    id: string,
    updates: Partial<Pick<Relation, 'type' | 'direction' | 'note'>>,
  ): Promise<void> {
    if (!this.db) throw new Error('Database not opened')

    const now = getNow()
    const fields: string[] = []
    const values: SqlValue[] = []

    if (updates.type !== undefined) {
      fields.push('type = ?')
      values.push(updates.type)
    }
    if (updates.direction !== undefined) {
      fields.push('direction = ?')
      values.push(updates.direction)
    }
    if (updates.note !== undefined) {
      fields.push('note = ?')
      values.push(updates.note)
    }

    fields.push('updated_at = ?')
    values.push(now)
    values.push(id)

    this.db.run(`UPDATE relations SET ${fields.join(', ')} WHERE id = ?`, values)
  }
  async deleteRelation(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('DELETE FROM relations WHERE id = ?', [id])
  }
  async getBacklinks(entryId: string): Promise<{ entry: Entry; linkText: string }[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec(
      `SELECT e.*, b.link_text FROM entries e JOIN backlinks b ON e.id = b.source_entry_id WHERE b.target_entry_id = ? ORDER BY b.created_at DESC`,
      [entryId],
    )
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      entry: {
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
      },
      linkText: row[19] as string,
    }))
  }
  async addBacklink(
    projectId: string,
    sourceEntryId: string,
    targetEntryId: string,
    linkText: string = '',
  ): Promise<void> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('bl')
    const now = getNow()

    this.db.run(
      'INSERT OR IGNORE INTO backlinks (id, project_id, source_entry_id, target_entry_id, link_text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [id, projectId, sourceEntryId, targetEntryId, linkText, now] as SqlValue[],
    )
  }
}

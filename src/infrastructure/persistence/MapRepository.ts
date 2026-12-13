import { SqlValue } from 'sql.js'
import { Entry, Anchor, EntryType, EntryStatus, EntryVisibility } from '@/types'
import { generateId, getNow } from '@/lib/utils'
import type { Database as RepositorySql } from 'sql.js'
/** MapRepository 仅负责本组世界数据的 SQL 读写。 */
export class MapRepository {
  constructor(private db: RepositorySql) {}
  async createAnchor(
    entryId: string,
    label: string,
    x: number,
    y: number,
    notes: string = '',
  ): Promise<Anchor> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('anc')
    const now = getNow()

    const anchor: Anchor = {
      id,
      entryId,
      label,
      x,
      y,
      notes,
      createdAt: now,
    }

    this.db.run(
      'INSERT INTO anchors (id, entry_id, label, x, y, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, entryId, label, x, y, notes, now] as SqlValue[],
    )

    return anchor
  }
  async getAnchors(entryId: string): Promise<Anchor[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM anchors WHERE entry_id = ? ORDER BY created_at', [entryId])
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      entryId: row[1] as string,
      label: row[2] as string,
      x: row[3] as number,
      y: row[4] as number,
      notes: row[5] as string,
      createdAt: row[6] as string,
    }))
  }
  async deleteAnchor(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('BEGIN TRANSACTION')
    try {
      this.db.run('UPDATE entries SET anchor_id = NULL WHERE anchor_id = ?', [id])
      this.db.run('DELETE FROM anchors WHERE id = ?', [id])
      this.db.run('COMMIT')
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }
  async updateEntryMapPosition(entryId: string, x: number | null, y: number | null): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('UPDATE entries SET map_position_x = ?, map_position_y = ? WHERE id = ?', [x, y, entryId])
  }
  async updateEntryAnchor(entryId: string, anchorId: string | null): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('UPDATE entries SET anchor_id = ? WHERE id = ?', [anchorId, entryId])
  }
  async getEntriesWithMapPosition(projectId: string): Promise<Entry[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec(
      'SELECT * FROM entries WHERE project_id = ? AND map_position_x IS NOT NULL AND map_position_y IS NOT NULL ORDER BY updated_at DESC',
      [projectId],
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
}

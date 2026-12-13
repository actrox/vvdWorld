import { SqlValue } from 'sql.js'
import { TimelineEvent, TimelineLink, Era } from '@/types'
import { generateId, getNow } from '@/lib/utils'
import type { Database as RepositorySql } from 'sql.js'
/** TimelineRepository 仅负责本组世界数据的 SQL 读写。 */
export class TimelineRepository {
  constructor(private db: RepositorySql) {}
  async createTimelineEvent(
    entryId: string,
    pointLabel: string,
    title: string,
    sortValue: number,
    description: string = '',
  ): Promise<TimelineEvent> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('t')
    const now = getNow()

    const event: TimelineEvent = {
      id,
      entryId,
      pointLabel,
      title,
      sortValue,
      description,
      createdAt: now,
    }

    this.db.run(
      'INSERT INTO timeline_events (id, entry_id, point_label, title, sort_value, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, entryId, pointLabel, title, sortValue, description, now] as SqlValue[],
    )

    return event
  }
  async getTimelineEvents(entryId: string): Promise<TimelineEvent[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM timeline_events WHERE entry_id = ? ORDER BY sort_value', [
      entryId,
    ])
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      entryId: row[1] as string,
      pointLabel: row[2] as string,
      title: row[3] as string,
      sortValue: row[4] as number,
      description: row[5] as string,
      createdAt: row[6] as string,
    }))
  }
  async getAllTimelineEvents(projectId: string): Promise<TimelineEvent[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec(
      `SELECT te.* FROM timeline_events te JOIN entries e ON te.entry_id = e.id WHERE e.project_id = ? ORDER BY te.sort_value`,
      [projectId],
    )
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      entryId: row[1] as string,
      pointLabel: row[2] as string,
      title: row[3] as string,
      sortValue: row[4] as number,
      description: row[5] as string,
      createdAt: row[6] as string,
    }))
  }
  async deleteTimelineEvent(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('DELETE FROM timeline_events WHERE id = ?', [id])
  }
  getTimelineLinks(projectId: string): TimelineLink[] {
    return (
      this.db.exec(
        'SELECT id, source_event_id, target_event_id, label FROM timeline_links WHERE project_id = ?',
        [projectId],
      )[0]?.values ?? []
    ).map(([id, sourceId, targetId, label]) => ({
      id: String(id),
      sourceId: String(sourceId),
      targetId: String(targetId),
      label: String(label),
    }))
  }

  saveTimelineLink(projectId: string, sourceId: string, targetId: string, label: string): void {
    const text = label.trim()
    if (sourceId === targetId || !text || text.length > 120) throw new Error('无效的事件关系')
    const count = this.db.exec(
      'SELECT COUNT(*) FROM timeline_events t JOIN entries e ON e.id = t.entry_id WHERE e.project_id = ? AND t.id IN (?, ?)',
      [projectId, sourceId, targetId],
    )[0]?.values[0]?.[0]
    if (count !== 2) throw new Error('无效的事件关系')
    this.db.run(
      'INSERT INTO timeline_links (id, project_id, source_event_id, target_event_id, label) VALUES (?, ?, ?, ?, ?) ON CONFLICT(project_id, source_event_id, target_event_id) DO UPDATE SET label = excluded.label',
      [generateId('tl'), projectId, sourceId, targetId, text],
    )
  }

  deleteTimelineLink(projectId: string, id: string): void {
    this.db.run('DELETE FROM timeline_links WHERE project_id = ? AND id = ?', [projectId, id])
  }

  async createEra(
    projectId: string,
    parentId: string | null,
    name: string,
    shortName: string,
    startSortValue: number,
    endSortValue: number,
    description = '',
    color = '#6366f1',
  ): Promise<Era> {
    if (!this.db) throw new Error('Database not opened')
    const id = generateId('era')
    const now = getNow()
    const era: Era = {
      id,
      projectId,
      parentId,
      name,
      shortName,
      startSortValue,
      endSortValue,
      description,
      color,
      createdAt: now,
    }
    this.db.run(
      `INSERT INTO eras (id, project_id, parent_id, name, short_name, start_sort_value, end_sort_value, description, color, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        projectId,
        parentId,
        name,
        shortName,
        startSortValue,
        endSortValue,
        description,
        color,
        now,
      ] as SqlValue[],
    )
    return era
  }
  async getEra(id: string): Promise<Era | null> {
    if (!this.db) throw new Error('Database not opened')
    const result = this.db.exec('SELECT * FROM eras WHERE id = ?', [id])
    if (result.length === 0 || result[0].values.length === 0) return null
    const row = result[0].values[0]
    return {
      id: row[0] as string,
      projectId: row[1] as string,
      parentId: row[2] as string | null,
      name: row[3] as string,
      shortName: row[4] as string,
      startSortValue: row[5] as number,
      endSortValue: row[6] as number,
      description: row[7] as string,
      color: row[8] as string,
      createdAt: row[9] as string,
    }
  }
  async updateEra(
    id: string,
    updates: Partial<
      Pick<
        Era,
        'name' | 'shortName' | 'startSortValue' | 'endSortValue' | 'description' | 'color' | 'parentId'
      >
    >,
  ): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    const fields: string[] = []
    const values: SqlValue[] = []
    if (updates.name !== undefined) {
      fields.push('name = ?')
      values.push(updates.name)
    }
    if (updates.shortName !== undefined) {
      fields.push('short_name = ?')
      values.push(updates.shortName)
    }
    if (updates.startSortValue !== undefined) {
      fields.push('start_sort_value = ?')
      values.push(updates.startSortValue)
    }
    if (updates.endSortValue !== undefined) {
      fields.push('end_sort_value = ?')
      values.push(updates.endSortValue)
    }
    if (updates.description !== undefined) {
      fields.push('description = ?')
      values.push(updates.description)
    }
    if (updates.color !== undefined) {
      fields.push('color = ?')
      values.push(updates.color)
    }
    if (updates.parentId !== undefined) {
      fields.push('parent_id = ?')
      values.push(updates.parentId)
    }
    if (fields.length === 0) return
    values.push(id)
    this.db.run(`UPDATE eras SET ${fields.join(', ')} WHERE id = ?`, values)
  }
  async deleteEra(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('UPDATE eras SET parent_id = NULL WHERE parent_id = ?', [id])
    this.db.run('DELETE FROM eras WHERE id = ?', [id])
  }
  async listEras(projectId: string): Promise<Era[]> {
    if (!this.db) throw new Error('Database not opened')
    const result = this.db.exec('SELECT * FROM eras WHERE project_id = ? ORDER BY start_sort_value', [
      projectId,
    ])
    if (result.length === 0) return []
    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      parentId: row[2] as string | null,
      name: row[3] as string,
      shortName: row[4] as string,
      startSortValue: row[5] as number,
      endSortValue: row[6] as number,
      description: row[7] as string,
      color: row[8] as string,
      createdAt: row[9] as string,
    }))
  }
  async buildEraTree(projectId: string): Promise<Array<Era & { children: Era[] }>> {
    const eras = await this.listEras(projectId)
    const eraMap = new Map<string, Era & { children: Era[] }>()
    const roots: Array<Era & { children: Era[] }> = []
    for (const era of eras) {
      eraMap.set(era.id, { ...era, children: [] })
    }
    for (const era of eras) {
      const node = eraMap.get(era.id)!
      if (era.parentId && eraMap.has(era.parentId)) {
        eraMap.get(era.parentId)!.children.push(node)
      } else {
        roots.push(node)
      }
    }
    return roots
  }
}

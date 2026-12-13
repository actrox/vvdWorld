import { SqlValue } from 'sql.js'
import { Asset } from '@/types'
import { generateId, getNow } from '@/lib/utils'
import { cacheAssetData } from '@/lib/assetSources'
import type { Database as RepositorySql } from 'sql.js'
/** AssetRepository 仅负责本组世界数据的 SQL 读写。 */
export class AssetRepository {
  constructor(private db: RepositorySql) {}
  async createAsset(
    projectId: string,
    kind: string,
    filename: string,
    relativePath: string,
    mimeType: string,
    size: number,
    checksum?: string,
  ): Promise<Asset> {
    if (!this.db) throw new Error('Database not opened')

    const id = generateId('ast')
    const now = getNow()

    const asset: Asset = {
      id,
      projectId,
      kind: kind as Asset['kind'],
      filename,
      relativePath,
      mimeType,
      size,
      checksum: checksum || null,
      createdAt: now,
    }

    this.db.run(
      'INSERT INTO assets (id, project_id, kind, filename, relative_path, mime_type, size, checksum, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, projectId, kind, filename, relativePath, mimeType, size, checksum || null, now] as SqlValue[],
    )

    return asset
  }
  async getAssets(projectId: string, kind?: string): Promise<Asset[]> {
    if (!this.db) throw new Error('Database not opened')

    const bytes = this.db.exec(
      'SELECT a.relative_path, d.data_url FROM asset_data d JOIN assets a ON a.id = d.asset_id WHERE a.project_id = ?',
      [projectId],
    )
    for (const [path, data] of bytes[0]?.values ?? []) cacheAssetData(String(path), String(data))

    const query = kind
      ? 'SELECT * FROM assets WHERE project_id = ? AND kind = ? ORDER BY created_at DESC'
      : 'SELECT * FROM assets WHERE project_id = ? ORDER BY created_at DESC'

    const result = this.db.exec(query, kind ? [projectId, kind] : [projectId])
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      kind: row[2] as Asset['kind'],
      filename: row[3] as string,
      relativePath: row[4] as string,
      mimeType: row[5] as string,
      size: row[6] as number,
      checksum: row[7] as string | null,
      createdAt: row[8] as string,
    }))
  }
  async deleteAsset(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('BEGIN TRANSACTION')
    try {
      this.db.run('UPDATE entries SET cover_asset_id = NULL WHERE cover_asset_id = ?', [id])
      this.db.run('DELETE FROM assets WHERE id = ?', [id])
      this.db.run('COMMIT')
    } catch (error) {
      this.db.run('ROLLBACK')
      throw error
    }
  }
  async updateEntryCoverAsset(entryId: string, assetId: string | null): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('UPDATE entries SET cover_asset_id = ? WHERE id = ?', [assetId, entryId])
  }
}

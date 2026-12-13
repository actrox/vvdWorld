import type { Database as SqlDatabase } from 'sql.js'
import { generateId, generateSlug, getNow } from '@/lib/utils'
import { emptyStudio, type StudioDocument } from '@/features/studio/model'
import {
  emptyProfile,
  validateProfile,
  type ProfileFields,
  type CharacterProfile,
} from '@/modules/characters/domain/profile'

export const CHARACTER_FIELD_KEYS: Record<string, keyof ProfileFields> = {
  chr_appearance: 'appearance',
  chr_personality: 'personality',
  chr_motivation: 'motivation',
}
export function readStudio(sql: SqlDatabase, projectId: string): StudioDocument {
  const value = sql.exec('SELECT document FROM studio_documents WHERE project_id = ?', [projectId])[0]
    ?.values[0]?.[0]
  return value ? JSON.parse(String(value)) : emptyStudio()
}
/** 只供仓储使用。界面保存 Studio 草稿不能覆盖正式角色档案。 */
export function writeStudio(sql: SqlDatabase, projectId: string, document: StudioDocument): void {
  sql.run('INSERT OR REPLACE INTO studio_documents (project_id, document) VALUES (?, ?)', [
    projectId,
    JSON.stringify(document),
  ])
}
function nextProfile(
  id: string,
  previous: CharacterProfile | undefined,
  fields: ProfileFields,
): CharacterProfile {
  validateProfile(fields)
  if (previous && JSON.stringify(previous.fields) === JSON.stringify(fields)) return previous
  return {
    id,
    fields: structuredClone(fields),
    revision: (previous?.revision || 0) + 1,
    savedAt: getNow(),
    history: previous
      ? [
          ...previous.history,
          { revision: previous.revision, fields: previous.fields, savedAt: previous.savedAt },
        ]
      : [],
  }
}
/** 同步事务内无 await，其他编辑和数据库导出无法观察到半份角色。 */
export function commitCharacter(
  sql: SqlDatabase,
  projectId: string,
  id: string | null,
  expectedRevision: number,
  fields: ProfileFields,
): CharacterProfile {
  validateProfile(fields)
  if (!sql.exec('SELECT id FROM projects WHERE id = ?', [projectId])[0]?.values.length)
    throw new Error('项目不存在')
  const doc = readStudio(sql, projectId)
  const previous = id ? doc.characters?.[id] : undefined
  if ((previous?.revision || 0) !== expectedRevision) throw new Error('角色已更新，请重新载入后比较修改')
  if (
    id &&
    !sql.exec("SELECT id FROM entries WHERE id = ? AND project_id = ? AND type = 'character'", [
      id,
      projectId,
    ])[0]?.values.length
  )
    throw new Error('角色不存在或不属于当前项目')
  const entryId = id || generateId('chr')
  const base = generateSlug(fields.name)
  let slug = base,
    suffix = 2
  while (
    sql.exec('SELECT id FROM entries WHERE project_id = ? AND slug = ? AND id != ?', [
      projectId,
      slug,
      entryId,
    ])[0]?.values.length
  )
    slug = `${base}-${suffix++}`
  const profile = nextProfile(entryId, previous, fields)
  sql.run('BEGIN TRANSACTION')
  try {
    if (!id)
      sql.run(
        "INSERT INTO entries (id, project_id, type, title, slug, summary, created_at, updated_at) VALUES (?, ?, 'character', ?, ?, ?, ?, ?)",
        [entryId, projectId, fields.name, slug, fields.concept, profile.savedAt, profile.savedAt],
      )
    else
      sql.run('UPDATE entries SET title = ?, slug = ?, summary = ?, updated_at = ? WHERE id = ?', [
        fields.name,
        slug,
        fields.concept,
        profile.savedAt,
        entryId,
      ])
    writeStudio(sql, projectId, { ...doc, characters: { ...doc.characters, [entryId]: profile } })
    // 已接管的内置字段只读档案，清除旧副本，避免两套可编辑值。
    for (const fieldId of Object.keys(CHARACTER_FIELD_KEYS))
      sql.run('DELETE FROM custom_field_values WHERE entry_id = ? AND field_id = ?', [entryId, fieldId])
    sql.run('COMMIT')
    return profile
  } catch (error) {
    sql.run('ROLLBACK')
    throw error
  }
}
/** 世界编辑器的名称/摘要和结构化字段共用同一份档案并推进修订。 */
export function updateCharacterFields(
  sql: SqlDatabase,
  entryId: string,
  changes: Partial<ProfileFields>,
): void {
  const projectId = sql.exec("SELECT project_id FROM entries WHERE id = ? AND type = 'character'", [
    entryId,
  ])[0]?.values[0]?.[0]
  if (!projectId) return
  const doc = readStudio(sql, String(projectId)),
    previous = doc.characters?.[entryId]
  if (!previous) return
  const profile = nextProfile(entryId, previous, { ...previous.fields, ...changes })
  writeStudio(sql, String(projectId), { ...doc, characters: { ...doc.characters, [entryId]: profile } })
}
export function findCharacter(sql: SqlDatabase, entryId: string): CharacterProfile | undefined {
  const projectId = sql.exec('SELECT project_id FROM entries WHERE id = ?', [entryId])[0]?.values[0]?.[0]
  return projectId ? readStudio(sql, String(projectId)).characters?.[entryId] : undefined
}

/** 未建立结构化档案的世界人物读取已有内置字段，接管时不丢失人工资料。 */
export function readCharacterProfile(
  sql: SqlDatabase,
  projectId: string,
  id: string,
): CharacterProfile | null {
  const row = sql.exec(
    "SELECT title, summary FROM entries WHERE id = ? AND project_id = ? AND type = 'character'",
    [id, projectId],
  )[0]?.values[0]
  if (!row) return null
  const profile = findCharacter(sql, id)
  if (profile) return profile
  const fields = { ...emptyProfile(), name: String(row[0]), concept: String(row[1] || '') }
  const values =
    sql.exec('SELECT field_id, value_text FROM custom_field_values WHERE entry_id = ?', [id])[0]?.values || []
  for (const [fieldId, encoded] of values) {
    const key = CHARACTER_FIELD_KEYS[String(fieldId)]
    if (key) {
      const value = JSON.parse(String(encoded))
      if (typeof value === 'string') fields[key] = value
    }
  }
  return { id, revision: 0, fields, history: [], savedAt: '' }
}

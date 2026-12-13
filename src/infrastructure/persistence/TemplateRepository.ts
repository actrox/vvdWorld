import {
  updateCharacterFields,
  findCharacter,
  CHARACTER_FIELD_KEYS,
} from '@/infrastructure/persistence/characterRepository'
import { SqlValue } from 'sql.js'
import { Template, EntryType, CustomFieldSchema, CustomFieldValue, BUILTIN_FIELD_SCHEMAS } from '@/types'
import { generateId, getNow } from '@/lib/utils'
import type { Database as RepositorySql } from 'sql.js'
/** TemplateRepository 仅负责本组世界数据的 SQL 读写。 */
export class TemplateRepository {
  constructor(private db: RepositorySql) {}
  async createTemplate(
    projectId: string,
    name: string,
    type: EntryType,
    description: string,
    content: string,
    tags: string[],
    aliases: string[],
  ): Promise<Template> {
    if (!this.db) throw new Error('Database not opened')
    const id = generateId('tpl')
    const now = getNow()
    const template: Template = {
      id,
      projectId,
      name,
      type,
      description,
      content,
      tags,
      aliases,
      createdAt: now,
      updatedAt: now,
    }
    this.db.run(
      'INSERT INTO templates (id, project_id, name, type, description, content, tags, aliases, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        id,
        projectId,
        name,
        type,
        description,
        content,
        JSON.stringify(tags),
        JSON.stringify(aliases),
        now,
        now,
      ] as SqlValue[],
    )
    return template
  }
  async getTemplates(projectId: string): Promise<Template[]> {
    if (!this.db) throw new Error('Database not opened')
    const result = this.db.exec('SELECT * FROM templates WHERE project_id = ? ORDER BY name', [projectId])
    if (result.length === 0 || result[0].values.length === 0) return []
    return result[0].values.map((row) => ({
      id: row[0] as string,
      projectId: row[1] as string,
      name: row[2] as string,
      type: row[3] as EntryType,
      description: row[4] as string,
      content: row[5] as string,
      tags: JSON.parse(row[6] as string) as string[],
      aliases: JSON.parse(row[7] as string) as string[],
      createdAt: row[8] as string,
      updatedAt: row[9] as string,
    }))
  }
  async getTemplate(id: string): Promise<Template | null> {
    if (!this.db) throw new Error('Database not opened')
    const result = this.db.exec('SELECT * FROM templates WHERE id = ?', [id])
    if (result.length === 0 || result[0].values.length === 0) return null
    const row = result[0].values[0]
    return {
      id: row[0] as string,
      projectId: row[1] as string,
      name: row[2] as string,
      type: row[3] as EntryType,
      description: row[4] as string,
      content: row[5] as string,
      tags: JSON.parse(row[6] as string) as string[],
      aliases: JSON.parse(row[7] as string) as string[],
      createdAt: row[8] as string,
      updatedAt: row[9] as string,
    }
  }
  async updateTemplate(
    id: string,
    name: string,
    type: EntryType,
    description: string,
    content: string,
    tags: string[],
    aliases: string[],
  ): Promise<Template | null> {
    if (!this.db) throw new Error('Database not opened')
    const now = getNow()
    const result = this.db.exec(
      'UPDATE templates SET name = ?, type = ?, description = ?, content = ?, tags = ?, aliases = ?, updated_at = ? WHERE id = ?',
      [
        name,
        type,
        description,
        content,
        JSON.stringify(tags),
        JSON.stringify(aliases),
        now,
        id,
      ] as SqlValue[],
    )
    if (result.length === 0) return null
    return this.getTemplate(id)
  }
  async deleteTemplate(id: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('DELETE FROM templates WHERE id = ?', [id])
  }
  async ensureBuiltinFieldSchemas(projectId: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    const now = getNow()

    for (const schema of BUILTIN_FIELD_SCHEMAS) {
      const existing = this.db.exec('SELECT id FROM custom_field_schemas WHERE id = ?', [schema.id])
      if (existing.length === 0 || existing[0].values.length === 0) {
        this.db.run(
          `INSERT INTO custom_field_schemas (id, project_id, key, label, type, entry_type, required, options, placeholder, default_value, sort_order, group_label, is_builtin, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            schema.id,
            projectId,
            schema.key,
            schema.label,
            schema.type,
            schema.entryType || null,
            schema.required ? 1 : 0,
            JSON.stringify(schema.options || []),
            schema.placeholder || '',
            schema.defaultValue !== undefined ? JSON.stringify(schema.defaultValue) : null,
            schema.sortOrder,
            schema.group || '',
            now,
          ] as SqlValue[],
        )
      }
    }
  }
  async listFieldSchemas(projectId: string, entryType?: EntryType): Promise<CustomFieldSchema[]> {
    if (!this.db) throw new Error('Database not opened')

    let query = 'SELECT * FROM custom_field_schemas WHERE (project_id = ? OR is_builtin = 1)'
    const params: SqlValue[] = [projectId]

    if (entryType) {
      query += ' AND (entry_type IS NULL OR entry_type = ?)'
      params.push(entryType)
    }

    query += ' ORDER BY sort_order ASC'

    const result = this.db.exec(query, params)
    if (result.length === 0) return []

    return result[0].values.map((row) => ({
      id: row[0] as string,
      key: row[2] as string,
      label: row[3] as string,
      type: row[4] as CustomFieldSchema['type'],
      entryType: row[5] as EntryType | undefined,
      required: row[6] === 1,
      options: JSON.parse(row[7] as string) as string[],
      placeholder: row[8] as string,
      defaultValue: row[9] ? JSON.parse(row[9] as string) : undefined,
      sortOrder: row[10] as number,
      group: row[11] as string,
    }))
  }
  async upsertFieldValue(
    entryId: string,
    fieldId: string,
    value: unknown,
    updatedAt?: string,
  ): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    const profileKey = CHARACTER_FIELD_KEYS[fieldId]
    if (profileKey && findCharacter(this.db, entryId)) {
      if (typeof value !== 'string') throw new Error('角色字段必须是文本')
      updateCharacterFields(this.db, entryId, { [profileKey]: value })
      return
    }
    const now = updatedAt || getNow()
    this.db.run(
      'INSERT OR REPLACE INTO custom_field_values (entry_id, field_id, value_text, updated_at) VALUES (?, ?, ?, ?)',
      [entryId, fieldId, JSON.stringify(value), now] as SqlValue[],
    )
  }
  async getEntryFieldValues(entryId: string): Promise<CustomFieldValue[]> {
    if (!this.db) throw new Error('Database not opened')

    const result = this.db.exec('SELECT * FROM custom_field_values WHERE entry_id = ?', [entryId])

    const values = (result[0]?.values || []).map((row) => ({
      entryId: row[0] as string,
      fieldId: row[1] as string,
      value: row[2] ? JSON.parse(row[2] as string) : null,
      updatedAt: row[3] as string,
    }))
    const profile = findCharacter(this.db, entryId)
    if (!profile) return values
    return [
      ...values.filter((value) => !CHARACTER_FIELD_KEYS[value.fieldId]),
      ...Object.entries(CHARACTER_FIELD_KEYS).map(([fieldId, key]) => ({
        entryId,
        fieldId,
        value: profile.fields[key],
        updatedAt: profile.savedAt,
      })),
    ]
  }
  async deleteFieldValuesForEntry(entryId: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('DELETE FROM custom_field_values WHERE entry_id = ?', [entryId])
  }
  async createCustomFieldSchema(
    projectId: string,
    schema: Omit<CustomFieldSchema, 'id'> & { id?: string },
  ): Promise<CustomFieldSchema> {
    if (!this.db) throw new Error('Database not opened')
    const now = getNow()
    const id = schema.id || generateId('cf')

    const fullSchema: CustomFieldSchema = {
      ...schema,
      id,
    }

    this.db.run(
      `INSERT INTO custom_field_schemas (id, project_id, key, label, type, entry_type, required, options, placeholder, default_value, sort_order, group_label, is_builtin, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id,
        projectId,
        schema.key,
        schema.label,
        schema.type,
        schema.entryType || null,
        schema.required ? 1 : 0,
        JSON.stringify(schema.options || []),
        schema.placeholder || '',
        schema.defaultValue !== undefined ? JSON.stringify(schema.defaultValue) : null,
        schema.sortOrder,
        schema.group || '',
        now,
      ] as SqlValue[],
    )

    return fullSchema
  }
  async deleteCustomFieldSchema(schemaId: string): Promise<void> {
    if (!this.db) throw new Error('Database not opened')
    this.db.run('DELETE FROM custom_field_values WHERE field_id = ?', [schemaId])
    this.db.run('DELETE FROM custom_field_schemas WHERE id = ?', [schemaId])
  }
}

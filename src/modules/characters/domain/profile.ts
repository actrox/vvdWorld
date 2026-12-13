export const PROFILE_FIELDS = {
  name: '角色名称',
  concept: '角色概念',
  appearance: '外貌',
  personality: '性格',
  motivation: '动机',
  background: '经历',
  relationships: '关系描述',
  arc: '成长弧线',
} as const
export type ProfileFields = Record<keyof typeof PROFILE_FIELDS, string>
export interface CharacterRevision {
  revision: number
  fields: ProfileFields
  savedAt: string
}
export interface CharacterProfile extends CharacterRevision {
  id: string
  history: CharacterRevision[]
}
export interface CardSource {
  characterId: string
  revision: number
  base: Record<string, string>
}
export const emptyProfile = (): ProfileFields =>
  Object.fromEntries(Object.keys(PROFILE_FIELDS).map((key) => [key, ''])) as ProfileFields
/** 正式档案必须完整校验，不能依赖表单输入或导入数据的类型声明。 */
export function validateProfile(fields: ProfileFields): void {
  if (
    !fields ||
    Object.keys(PROFILE_FIELDS).some((key) => typeof fields[key as keyof ProfileFields] !== 'string')
  )
    throw new Error('角色字段格式错误')
  if (!fields.name.trim()) throw new Error('请填写角色名称')
  if (Object.values(fields).some((value) => value.length > 100000)) throw new Error('角色字段过长')
}
/** 酒馆专属字段不参与投影，避免同步时覆盖开场白和提示词。 */
export function projectCard(fields: ProfileFields): Record<string, string> {
  return {
    name: fields.name,
    description: [
      fields.concept,
      fields.appearance,
      fields.background,
      fields.motivation,
      fields.arc,
      fields.relationships,
    ]
      .filter(Boolean)
      .join('\n\n'),
    personality: fields.personality,
  }
}
export function previewCardSync(source: CardSource, current: Record<string, string>, fields: ProfileFields) {
  return Object.entries(projectCard(fields))
    .filter(([key, value]) => value !== source.base[key])
    .map(([key, value]) => ({
      key,
      before: source.base[key] || '',
      current: current[key] || '',
      incoming: value,
      conflict: current[key] !== source.base[key] && current[key] !== value,
    }))
}

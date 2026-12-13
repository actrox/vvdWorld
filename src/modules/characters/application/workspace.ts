import type { CharacterProfile, ProfileFields } from '../domain/profile'
/** 工作台依赖能力接口，不接触数据库、全局 Store 或桌面桥接。 */
export interface CharacterWorkspacePort {
  initialId(): string | null
  seed(): string
  list(): { id: string; title: string; summary: string; cover?: string }[]
  read(id: string): CharacterProfile | null
  save(id: string | null, revision: number, fields: ProfileFields): Promise<CharacterProfile>
  persist(): Promise<void>
  createCard(profile: CharacterProfile): Promise<void>
  generate(fields: ProfileFields, seed: string): Promise<ProfileFields>
  cancel(): void
  registerFlush(flush: () => Promise<void>): () => void
}

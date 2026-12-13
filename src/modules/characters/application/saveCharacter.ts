import { validateProfile, type CharacterProfile, type ProfileFields } from '../domain/profile'
export interface CharacterRepository {
  saveCharacter(
    projectId: string,
    id: string | null,
    expectedRevision: number,
    fields: ProfileFields,
  ): Promise<CharacterProfile>
}
export interface CharacterPersistence {
  persist(): Promise<void>
}
/** 内存事务与持久化分别完成；持久化失败由界面保留草稿并允许重试。 */
export function createCharacterService(repository: CharacterRepository, persistence: CharacterPersistence) {
  return {
    async save(projectId: string, id: string | null, expectedRevision: number, fields: ProfileFields) {
      validateProfile(fields)
      return repository.saveCharacter(projectId, id, expectedRevision, fields)
    },
    persist: () => persistence.persist(),
  }
}

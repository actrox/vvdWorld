import { describe, expect, it } from 'vitest'
import { Database } from '@/lib/storage/database'
import { emptyProfile, previewCardSync, projectCard } from '@/modules/characters/domain/profile'

describe('character lifecycle', () => {
  it('keeps identity through rename and rejects stale revisions', async () => {
    const db = new Database()
    await db.open()
    const project = await db.createProject('OC')
    const initial = await db.saveCharacter(project.id, null, 0, {
      ...emptyProfile(),
      name: 'A',
      personality: 'calm',
    })
    const next = await db.saveCharacter(project.id, initial.id, 1, { ...initial.fields, name: 'B' })
    expect(next.id).toBe(initial.id)
    expect(next.history[0].fields.name).toBe('A')
    await expect(db.saveCharacter(project.id, initial.id, 1, initial.fields)).rejects.toThrow()
    expect((await db.getEntry(initial.id))?.title).toBe('B')
    const other = await db.createProject('other')
    await expect(db.saveCharacter(other.id, initial.id, 0, initial.fields)).rejects.toThrow()
    const doc = db.getStudio(project.id)
    const base = projectCard(next.fields)
    db.saveStudio(project.id, {
      ...doc,
      cards: [
        {
          id: 'card',
          draft: { ...doc.drafts.tavern, ...base },
          book: [],
          source: { characterId: next.id, revision: 2, base },
        },
      ],
    })
    const imported = new Database()
    await imported.open()
    const copy = await imported.importProjectJSON(await db.exportProjectJSON(project.id))
    const restored = imported.getStudio(copy.id)
    const card = restored.cards![0]
    expect(restored.characters![card.source!.characterId].fields.name).toBe('B')
    expect(card.source!.characterId).not.toBe(initial.id)
    await db.close()
    await imported.close()
  })
  it('serializes competing writes before checking revisions', async () => {
    const db = new Database()
    await db.open()
    const project = await db.createProject('concurrent')
    const profile = await db.saveCharacter(project.id, null, 0, { ...emptyProfile(), name: 'A' })
    const results = await Promise.allSettled([
      db.saveCharacter(project.id, profile.id, 1, { ...profile.fields, name: 'B' }),
      db.saveCharacter(project.id, profile.id, 1, { ...profile.fields, name: 'C' }),
    ])
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected'])
    expect(db.getStudio(project.id).characters![profile.id].revision).toBe(2)
    await db.close()
  })
  it('shares world fields, protects profiles from stale studio writes, and detaches deleted characters', async () => {
    const db = new Database()
    await db.open()
    const project = await db.createProject('ownership')
    const profile = await db.saveCharacter(project.id, null, 0, {
      ...emptyProfile(),
      name: 'A',
      appearance: 'blue',
    })
    const stale = db.getStudio(project.id)
    await db.updateEntry(profile.id, { title: 'B', summary: 'changed' })
    await db.upsertFieldValue(profile.id, 'chr_appearance', 'red')
    db.saveStudio(project.id, stale)
    const current = db.getStudio(project.id).characters![profile.id]
    expect(current.fields).toMatchObject({ name: 'B', concept: 'changed', appearance: 'red' })
    expect(current.revision).toBe(3)
    expect(
      (await db.getEntryFieldValues(profile.id)).find((field) => field.fieldId === 'chr_appearance')?.value,
    ).toBe('red')
    await expect(db.saveCharacter(project.id, profile.id, 1, profile.fields)).rejects.toThrow()
    await db.deleteEntry(profile.id)
    expect(db.getStudio(project.id).characters?.[profile.id]).toBeUndefined()
    db.saveStudio(project.id, stale)
    expect(db.getStudio(project.id).characters?.[profile.id]).toBeUndefined()
    await db.close()
  })
  it('keeps session snapshots immutable across studio saves and character edits', async () => {
    const db = new Database()
    await db.open()
    const project = await db.createProject('session')
    const profile = await db.saveCharacter(project.id, null, 0, { ...emptyProfile(), name: 'A' })
    const doc = db.getStudio(project.id)
    const snapshot = { id: 'card', draft: { ...doc.drafts.tavern, name: 'A' }, book: [] }
    db.saveStudio(project.id, { ...doc, sessionCards: { room: [snapshot] } })
    await db.saveCharacter(project.id, profile.id, 1, { ...profile.fields, name: 'B' })
    db.saveStudio(project.id, {
      ...doc,
      sessionCards: { room: [{ ...snapshot, draft: { ...snapshot.draft, name: 'B' } }] },
    })
    expect(db.getStudio(project.id).sessionCards!.room[0].draft.name).toBe('A')
    await db.close()
  })
  it('detects three-way conflicts without including tavern-only fields', () => {
    const fields = { ...emptyProfile(), name: 'A', personality: 'calm' }
    const base = projectCard(fields)
    const changes = previewCardSync(
      { characterId: 'a', revision: 1, base },
      { ...base, personality: 'custom', first_mes: 'hello' },
      { ...fields, personality: 'angry' },
    )
    expect(changes).toEqual([
      { key: 'personality', before: 'calm', current: 'custom', incoming: 'angry', conflict: true },
    ])
  })
})

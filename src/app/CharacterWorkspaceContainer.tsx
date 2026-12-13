import { resolveAssetSource, getEntryPlaceholderSource } from '@/lib/assetSources'
import { useMemo, useState } from 'react'
import type { Database } from '@/lib/storage/database'
import { useStore } from '@/store'
import { registerDraftFlusher } from '@/lib/storage/saveQueue'
import { emptyProfile, projectCard } from '@/modules/characters/domain/profile'
import type { CharacterWorkspacePort } from '@/modules/characters/application/workspace'
import { CharacterWorkspace } from '@/modules/characters/ui/CharacterWorkspace'
import { AISettingsModal } from '@/features/novel/AISettingsModal'
import { parseDraft, studioPrompt } from '@/features/studio/model'

/** 组装平台能力；领域和 UI 均不依赖这些具体实现。 */
export function CharacterWorkspaceContainer({
  database,
  projectId,
  onBusyChange,
}: {
  database: Database
  projectId: string
  onBusyChange: (busy: boolean) => void
}) {
  const [settings, setSettings] = useState(false)
  useStore((s) => s.entries)
  const port = useMemo<CharacterWorkspacePort>(() => {
    let request: string | null = null
    const persist = async () => {
      if (useStore.getState().currentProject?.id !== projectId) throw new Error('项目已切换，取消保存')
      if (!(await useStore.getState().saveProject())) throw new Error('磁盘保存失败，请重试保存')
    }
    return {
      initialId: () => useStore.getState().selectedEntryId,
      seed: () => database.getStudio(projectId).seeds?.oc || '',
      list: () =>
        useStore
          .getState()
          .entries.filter((entry) => entry.type === 'character')
          .map((entry) => ({
            ...entry,
            cover: resolveAssetSource(
              useStore.getState().projectAssets.find((asset) => asset.id === entry.coverAssetId),
              getEntryPlaceholderSource('character'),
            ),
          })),
      read: (id) => database.getCharacterProfile(projectId, id),
      save: async (id, revision, fields) => {
        if (useStore.getState().currentProject?.id !== projectId) throw new Error('项目已切换')
        const profile = await database.saveCharacter(projectId, id, revision, fields)
        await useStore.getState().fetchEntries()
        return profile
      },
      persist,
      createCard: async (profile) => {
        const doc = database.getStudio(projectId),
          current = doc.characters?.[profile.id]
        if (!current || current.revision !== profile.revision) throw new Error('角色已更新，请重新载入')
        const id = `oc-${profile.id}-${profile.revision}`
        if (!doc.cards?.some((card) => card.id === id)) {
          if ((doc.cards?.length || 0) >= 100) throw new Error('角色卡收藏最多 100 张')
          const base = projectCard(profile.fields)
          database.saveStudio(projectId, {
            ...doc,
            cards: [
              ...(doc.cards || []),
              {
                id,
                draft: {
                  name: '',
                  description: '',
                  personality: '',
                  scenario: '',
                  first_mes: '',
                  mes_example: '',
                  creator_notes: '',
                  ...base,
                },
                book: [],
                source: { characterId: profile.id, revision: profile.revision, base },
              },
            ],
          })
        }
        await persist()
      },
      generate: async (fields, seed) => {
        const api = window.novelAI
        if (!api) throw new Error('AI 辅助需要桌面版')
        const doc = database.getStudio(projectId)
        database.saveStudio(projectId, { ...doc, seeds: { ...doc.seeds, oc: seed } })
        await persist()
        const id = crypto.randomUUID()
        request = id
        try {
          const result = await api.generate({
            id,
            messages: studioPrompt(
              'oc',
              { ...doc, drafts: { ...doc.drafts, oc: fields }, seeds: { ...doc.seeds, oc: seed } },
              useStore.getState().entries,
              useStore.getState().relations,
            ),
          })
          if (request !== id) throw new Error('生成已取消')
          if (!result.ok) throw new Error(result.error || '生成失败')
          const draft = { ...emptyProfile(), ...parseDraft('oc', result.text || '') }
          return draft
        } finally {
          if (request === id) request = null
        }
      },
      cancel: () => {
        if (request) {
          void window.novelAI?.cancel(request)
          request = null
        }
      },
      registerFlush: registerDraftFlusher,
    }
  }, [database, projectId])
  return (
    <>
      <CharacterWorkspace port={port} onBusyChange={onBusyChange} onSettings={() => setSettings(true)} />
      {settings && <AISettingsModal onClose={() => setSettings(false)} />}
    </>
  )
}

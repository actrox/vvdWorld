import { afterEach, describe, expect, it, vi } from 'vitest'
import { useStore } from '@/store'
import { Database } from '@/lib/storage/database'
import { saveProjectData } from '@/infrastructure/persistence/projectFiles'
vi.mock('@/infrastructure/persistence/projectFiles', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/infrastructure/persistence/projectFiles')>()),
  saveProjectData: vi.fn(),
}))
afterEach(() => {
  vi.restoreAllMocks()
  useStore.setState({ database: null, currentProject: null, saveStatus: 'idle' })
})
describe('project persistence outcome', () => {
  it('returns a failed outcome even when another project replaces the active state', async () => {
    const db = new Database()
    await db.open()
    const first = await db.createProject('first'),
      second = await db.createProject('second')
    useStore.setState({ database: db, currentProject: first })
    let finish!: (result: { ok: boolean; error: string }) => void
    vi.mocked(saveProjectData).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const saved = useStore.getState().saveProject()
    await vi.waitFor(() => expect(finish).toBeDefined())
    useStore.setState({ currentProject: second, saveStatus: 'idle' })
    finish({ ok: false, error: 'disk unavailable' })
    expect(await saved).toBe(false)
    expect(useStore.getState().saveStatus).toBe('idle')
    await db.close()
  })
  it('keeps failures visible and allows the next queued save to succeed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = new Database()
    await db.open()
    const project = await db.createProject('retry')
    useStore.setState({ database: db, currentProject: project, recentProjects: [] })
    vi.mocked(saveProjectData)
      .mockResolvedValueOnce({ ok: false, error: 'disk unavailable' })
      .mockResolvedValueOnce({ ok: true })
    expect(await useStore.getState().saveProject()).toBe(false)
    expect(useStore.getState().saveStatus).toBe('error')
    expect(await useStore.getState().saveProject()).toBe(true)
    expect(useStore.getState().saveStatus).toBe('saved')
    await db.close()
  })
})

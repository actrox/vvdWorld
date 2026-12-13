import { saveAs } from 'file-saver'
import { Database, saveProjectData } from '@/lib/storage/database'
import { enqueueSave } from '@/lib/storage/saveQueue'
import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
let saveRevision = 0
/** persistence 状态操作；通过 set/get 显式连接其余切片。 */
export const createPersistenceSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'saveProject'
    | 'exportProjectJSON'
    | 'getProjectBackupJSON'
    | 'importProjectBackupJSON'
    | 'importProjectJSON'
  >
> = (set, get) => ({
  saveProject: async () => {
    const { database, currentProject, recentProjects } = get()
    if (!database || !currentProject) return false
    const revision = ++saveRevision
    set({ saveStatus: 'saving', saveError: null })
    try {
      const dbData = await database.exportDatabase()
      const result = await enqueueSave(() => saveProjectData(currentProject.id, currentProject, dbData))
      if (!result.ok) throw new Error(result.error || '保存失败')
      if (get().currentProject?.id !== currentProject.id || revision !== saveRevision) return true

      const now = new Date().toISOString()
      const updatedRecent = recentProjects.map((p) =>
        p.id === currentProject.id
          ? {
              ...p,
              name: currentProject.name,
              path: currentProject.slug,
              mode: currentProject.mode,
              lastOpened: now,
            }
          : p,
      )
      if (!updatedRecent.some((p) => p.id === currentProject.id)) {
        updatedRecent.unshift({
          id: currentProject.id,
          name: currentProject.name,
          path: currentProject.slug,
          mode: currentProject.mode,
          lastOpened: now,
        })
      }
      const trimmed = updatedRecent.slice(0, 20)
      set({ recentProjects: trimmed, lastSaveTime: now, saveStatus: 'saved', saveError: null })
      await get().saveRecentProjects()
      return true
    } catch (error) {
      if (get().currentProject?.id !== currentProject.id || revision !== saveRevision) return false
      const message = error instanceof Error ? error.message : '未知错误'
      console.error('Save failed:', error)
      set({ saveStatus: 'error', saveError: message })
      return false
    }
  },
  exportProjectJSON: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) {
      alert('请先打开一个项目')
      return
    }

    try {
      const jsonStr = await database.exportProjectJSON(currentProject.id)
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' })
      const date = new Date()
      const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`
      const fileName = `${currentProject.name}_wdworld_backup_${dateStr}.json`
      saveAs(blob, fileName)
    } catch (error) {
      console.error('Export failed:', error)
      alert(`导出失败：${error instanceof Error ? error.message : '未知错误'}`)
    }
  },
  getProjectBackupJSON: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) throw new Error('请先打开一个项目')
    return database.exportProjectJSON(currentProject.id)
  },
  importProjectBackupJSON: async (text) => {
    const db = new Database()
    await db.open()
    try {
      const newProject = await db.importProjectJSON(text)
      const dbData = await db.exportDatabase()
      const result = await enqueueSave(() => saveProjectData(newProject.id, newProject, dbData))
      if (!result.ok) throw new Error(result.error || '导入后的项目保存失败')
      await get().openProject(newProject.id)
      return newProject
    } finally {
      await db.close()
    }
  },
  importProjectJSON: async (file: File) => {
    try {
      const text = await file.text()
      await get().importProjectBackupJSON(text)
    } catch (error) {
      console.error('Import failed:', error)
      alert(`导入失败：${error instanceof Error ? error.message : '未知错误'}`)
    }
  },
})

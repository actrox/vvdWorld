import type { Project } from '@/types'
function isElectronEnv(): boolean {
  return typeof window !== 'undefined' && !!window.wdAPI
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = ''
  const len = bytes.byteLength
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64)
  const len = binary.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

interface IDBProjectRecord {
  id: string
  project: Project
  dbBase64: string
  updatedAt: string
  createdAt?: string
  name?: string
}

let idbPromise: Promise<IDBDatabase> | null = null

function openIDB(): Promise<IDBDatabase> {
  if (idbPromise) return idbPromise
  idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open('wdworld', 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('recent')) {
        db.createObjectStore('recent')
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return idbPromise
}

function idbPut<T>(store: string, value: T, key?: IDBValidKey): Promise<void> {
  return openIDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite')
        const os = tx.objectStore(store)
        const req = key !== undefined ? os.put(value, key) : os.put(value)
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted'))
        tx.onerror = () => reject(tx.error)
        req.onerror = () => reject(req.error)
      }),
  )
}

function idbGet<T>(store: string, key: IDBValidKey): Promise<T | undefined> {
  return openIDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(store, 'readonly')
        const req = tx.objectStore(store).get(key)
        req.onsuccess = () => resolve(req.result as T | undefined)
        req.onerror = () => reject(req.error)
      }),
  )
}

function idbGetAll<T>(store: string): Promise<T[]> {
  return openIDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(store, 'readonly')
        const req = tx.objectStore(store).getAll()
        req.onsuccess = () => resolve(req.result as T[])
        req.onerror = () => reject(req.error)
      }),
  )
}

function idbDelete(store: string, key: IDBValidKey): Promise<void> {
  return openIDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite')
        const req = tx.objectStore(store).delete(key)
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted'))
        tx.onerror = () => reject(tx.error)
        req.onerror = () => reject(req.error)
      }),
  )
}

export async function saveProjectData(
  projectId: string,
  project: Project,
  dbData: Uint8Array,
): Promise<{ ok: boolean; error?: string }> {
  const dbBase64 = uint8ToBase64(dbData)
  const projectJson = JSON.stringify(project)
  const now = new Date().toISOString()

  if (isElectronEnv() && window.wdAPI) {
    try {
      return await window.wdAPI.saveProject(projectId, projectJson, dbBase64)
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }

  try {
    const record: IDBProjectRecord = {
      id: projectId,
      project,
      dbBase64,
      updatedAt: now,
      createdAt: project.createdAt,
      name: project.name,
    }
    await idbPut('projects', record)
  } catch (e) {
    try {
      localStorage.setItem(`wdworld_project_${projectId}`, projectJson)
      localStorage.setItem(`wdworld_db_${projectId}`, dbBase64)
    } catch (err) {
      if ((err as DOMException).name === 'QuotaExceededError') {
        return { ok: false, error: '存储配额不足' }
      }
      return { ok: false, error: (err as Error).message }
    }
  }

  return { ok: true }
}

export async function loadProjectData(
  projectId: string,
): Promise<{ project: Project; dbData: Uint8Array } | null> {
  if (isElectronEnv() && window.wdAPI) {
    try {
      const result = await window.wdAPI.loadProject(projectId)
      if (!result || !result.projectJson || !result.dbBase64) return null
      const project = JSON.parse(result.projectJson) as Project
      const dbData = base64ToUint8(result.dbBase64)
      return { project, dbData }
    } catch {
      return null
    }
  }

  try {
    const record = await idbGet<IDBProjectRecord>('projects', projectId)
    if (record) {
      return { project: record.project, dbData: base64ToUint8(record.dbBase64) }
    }
  } catch {}

  const projectStr = localStorage.getItem(`wdworld_project_${projectId}`)
  const dbStr = localStorage.getItem(`wdworld_db_${projectId}`)
  if (!projectStr || !dbStr) return null
  try {
    const project = JSON.parse(projectStr) as Project
    const dbData = base64ToUint8(dbStr)
    return { project, dbData }
  } catch {
    return null
  }
}

export async function saveRecentProjects(list: unknown): Promise<{ ok: boolean; error?: string }> {
  if (isElectronEnv() && window.wdAPI) {
    try {
      return await window.wdAPI.saveRecentProjects(list)
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }

  try {
    await idbPut('recent', list, 'list')
  } catch {
    try {
      localStorage.setItem('wdworld_recent_projects', JSON.stringify(list))
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }
  return { ok: true }
}

export async function loadRecentProjects(): Promise<unknown | null> {
  if (isElectronEnv() && window.wdAPI) {
    try {
      const result = await window.wdAPI.loadRecentProjects()
      if (result && result.list !== undefined) return result.list
    } catch {}
  }

  try {
    const val = await idbGet<unknown>('recent', 'list')
    if (val !== undefined) return val
  } catch {}

  const raw = localStorage.getItem('wdworld_recent_projects')
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

interface StoredProjectInfo {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

export async function listStoredProjects(): Promise<StoredProjectInfo[]> {
  if (isElectronEnv() && window.wdAPI) {
    try {
      const result = await window.wdAPI.listProjects()
      if (result.projects) return result.projects
    } catch {}
  }

  try {
    const records = await idbGetAll<IDBProjectRecord>('projects')
    if (records.length > 0) {
      return records.map((r) => ({
        id: r.id,
        name: r.name ?? r.project.name,
        createdAt: r.createdAt ?? r.project.createdAt,
        updatedAt: r.updatedAt ?? r.project.updatedAt,
      }))
    }
  } catch {}

  const results: StoredProjectInfo[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !key.startsWith('wdworld_project_')) continue
    const id = key.slice('wdworld_project_'.length)
    try {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const p = JSON.parse(raw) as Project
      results.push({
        id,
        name: p.name,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })
    } catch {}
  }
  return results
}

export async function deleteStoredProject(projectId: string): Promise<{ ok: boolean; error?: string }> {
  if (isElectronEnv() && window.wdAPI) {
    try {
      await window.wdAPI.deleteProject(projectId)
    } catch {}
  }

  try {
    await idbDelete('projects', projectId)
  } catch {}

  try {
    localStorage.removeItem(`wdworld_project_${projectId}`)
    localStorage.removeItem(`wdworld_db_${projectId}`)
  } catch {}

  return { ok: true }
}

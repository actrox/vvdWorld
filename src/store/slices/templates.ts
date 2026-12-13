import type { StateCreator } from 'zustand'
import type { AppStore, AppActions } from '../contracts'
/** templates 状态操作；通过 set/get 显式连接其余切片。 */
export const createTemplatesSlice: StateCreator<
  AppStore,
  [],
  [],
  Pick<
    AppActions,
    | 'fetchTemplates'
    | 'createTemplate'
    | 'updateTemplate'
    | 'deleteTemplate'
    | 'fetchFieldSchemas'
    | 'fetchEntryFieldValues'
    | 'saveFieldValue'
    | 'createCustomField'
    | 'deleteCustomField'
  >
> = (set, get) => ({
  fetchTemplates: async () => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    const templates = await database.getTemplates(currentProject.id)
    set({ templates })
  },
  createTemplate: async (name, type, description, content, tags, aliases) => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    await database.createTemplate(currentProject.id, name, type, description, content, tags, aliases)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchTemplates()
  },
  updateTemplate: async (id, name, type, description, content, tags, aliases) => {
    const { database } = get()
    if (!database) return

    await database.updateTemplate(id, name, type, description, content, tags, aliases)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchTemplates()
  },
  deleteTemplate: async (id) => {
    const { database } = get()
    if (!database) return

    await database.deleteTemplate(id)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchTemplates()
  },
  fetchFieldSchemas: async (entryType) => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    await database.ensureBuiltinFieldSchemas(currentProject.id)
    const schemas = await database.listFieldSchemas(currentProject.id, entryType)
    set({ fieldSchemas: schemas })
  },
  fetchEntryFieldValues: async (entryId) => {
    const { database } = get()
    if (!database) return

    const values = await database.getEntryFieldValues(entryId)
    if (get().selectedEntryId === entryId) set({ entryFieldValues: values })
  },
  saveFieldValue: async (entryId, fieldId, value) => {
    const { database } = get()
    if (!database) return

    await database.upsertFieldValue(entryId, fieldId, value)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchEntryFieldValues(entryId)
  },
  createCustomField: async (schema) => {
    const { database, currentProject } = get()
    if (!database || !currentProject) return

    await database.createCustomFieldSchema(currentProject.id, schema)

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }

    await get().fetchFieldSchemas()
  },
  deleteCustomField: async (schemaId) => {
    const { database } = get()
    if (!database) return

    await database.deleteCustomFieldSchema(schemaId)

    set((state) => ({
      fieldSchemas: state.fieldSchemas.filter((schema) => schema.id !== schemaId),
      entryFieldValues: state.entryFieldValues.filter((value) => value.fieldId !== schemaId),
    }))

    if (get().autoSaveEnabled) {
      await get().saveProject()
    }
  },
})

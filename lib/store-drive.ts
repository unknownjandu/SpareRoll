import { cleanText, extensionFor, isSafeId } from "@/lib/ids"
import { DriveConflictError, type DriveApi } from "@/lib/drive-client"
import { StorageError } from "@/lib/store-error"
import type { EventState, PhotoMeta, PhotoStore } from "@/lib/types"

const INDEX = "_spare-roll.json"
const DEFAULT_STATE: EventState = { uploadsOpen: true }

type GuestRecord = { n: number; folderId: string; label: string }
type IndexFile = {
  uploadsOpen: boolean
  nextGuest: number
  guests: Record<string, GuestRecord>
  photos: PhotoMeta[]
}

function emptyIndex(): IndexFile {
  return { uploadsOpen: true, nextGuest: 1, guests: {}, photos: [] }
}

function chainLock() {
  let tail = Promise.resolve()
  return async function lock<T>(task: () => Promise<T>): Promise<T> {
    const run = tail.then(task, task)
    tail = run.then(
      () => undefined,
      () => undefined,
    )
    return run
  }
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, "0")
}

function guestLabel(n: number, meta: Pick<PhotoMeta, "guestName" | "device">): string {
  const device = cleanText(meta.device, 30).replace(/[\\/:*?"<>|]/g, "") || "Phone"
  const name = cleanText(meta.guestName, 30).replace(/[\\/:*?"<>|]/g, "")
  return `Guest ${pad(n, 3)} - ${device}${name ? ` - ${name}` : ""}`
}

function photoName(meta: PhotoMeta): string {
  return `${pad(meta.shot || 0, 4)}_${meta.id}.${extensionFor(meta.contentType)}`
}

export function createDriveStore(api: DriveApi): PhotoStore {
  const lock = chainLock()

  async function loadIndex(): Promise<{ data: IndexFile; id?: string; etag?: string }> {
    const found = await api.findByName(api.folderId, INDEX)
    if (!found) return { data: emptyIndex() }
    const body = await api.readText(found.id)
    if (!body) return { data: emptyIndex(), id: found.id, etag: found.etag }
    try {
      const parsed = JSON.parse(body.text) as IndexFile
      return {
        data: {
          uploadsOpen: parsed.uploadsOpen !== false,
          nextGuest: Number.isInteger(parsed.nextGuest) && parsed.nextGuest > 0 ? parsed.nextGuest : 1,
          guests: parsed.guests && typeof parsed.guests === "object" ? parsed.guests : {},
          photos: Array.isArray(parsed.photos) ? parsed.photos.filter((item) => item && isSafeId(item.id)) : [],
        },
        id: found.id,
        etag: body.etag,
      }
    } catch {
      return { data: emptyIndex(), id: found.id, etag: body.etag }
    }
  }

  async function saveIndex(data: IndexFile, existing?: { id: string; etag: string }) {
    await api.writeText(api.folderId, INDEX, JSON.stringify(data), existing)
  }

  async function mutate<T>(change: (data: IndexFile) => Promise<T> | T): Promise<T> {
    let lastError: unknown
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const current = await loadIndex()
      const result = await change(current.data)
      try {
        await saveIndex(
          current.data,
          current.id && current.etag ? { id: current.id, etag: current.etag } : undefined,
        )
        return result
      } catch (error) {
        lastError = error
        if (!(error instanceof DriveConflictError) || attempt === 7) throw error
      }
    }
    throw lastError
  }

  async function guestFolder(data: IndexFile, meta: PhotoMeta): Promise<GuestRecord> {
    const existing = data.guests[meta.guestId]
    if (existing) {
      const want = guestLabel(existing.n, meta)
      if (want !== existing.label) {
        await api.rename(existing.folderId, want)
        existing.label = want
      }
      return existing
    }
    const n = data.nextGuest
    data.nextGuest = n + 1
    const label = guestLabel(n, meta)
    const folder = await api.mkdir(api.folderId, label)
    const record = { n, folderId: folder.id, label }
    data.guests[meta.guestId] = record
    return record
  }

  return {
    async put(meta, bytes) {
      if (!isSafeId(meta.id) || !isSafeId(meta.guestId)) throw new Error("Invalid photo id.")
      await lock(async () => {
        await mutate(async (data) => {
          if (data.photos.some((item) => item.id === meta.id)) return
          const folder = await guestFolder(data, meta)
          const stored = { ...meta, folderId: folder.folderId }
          const already = await api.findByName(folder.folderId, photoName(stored))
          const file =
            already ??
            (await api.upload(folder.folderId, photoName(stored), stored.contentType, bytes, {
              photoId: stored.id,
              guestId: stored.guestId,
              sample: stored.sample ? "1" : "0",
            }))
          stored.driveFileId = file.id
          data.photos.unshift(stored)
        })
      })
    },
    async get(id) {
      if (!isSafeId(id)) return null
      const { data } = await loadIndex()
      const meta = data.photos.find((item) => item.id === id)
      if (!meta?.driveFileId) return null
      const bytes = await api.download(meta.driveFileId)
      if (!bytes) return null
      return { meta, bytes }
    },
    async list() {
      const { data } = await loadIndex()
      return data.photos
    },
    async update(id, patch) {
      if (!isSafeId(id)) return null
      return lock(() =>
        mutate((data) => {
          const meta = data.photos.find((item) => item.id === id)
          if (!meta) return null
          meta.hidden = patch.hidden
          return meta
        }),
      )
    },
    async remove(id) {
      if (!isSafeId(id)) return
      await lock(async () => {
        await mutate(async (data) => {
          const meta = data.photos.find((item) => item.id === id)
          if (meta?.driveFileId) await api.remove(meta.driveFileId).catch(() => undefined)
          data.photos = data.photos.filter((item) => item.id !== id)
        })
      })
    },
    async getState() {
      try {
        const { data } = await loadIndex()
        return { uploadsOpen: data.uploadsOpen !== false }
      } catch (error) {
        throw new StorageError(error instanceof Error ? error.message : "Could not read the Google Drive album.")
      }
    },
    async setState(state) {
      await lock(async () => {
        await mutate((data) => {
          data.uploadsOpen = state.uploadsOpen
        })
      })
    },
  }
}

export function createUnavailableStore(): PhotoStore {
  const fail = () =>
    Promise.reject(
      new StorageError(
        "Google Drive is not connected. Set GOOGLE_DRIVE_FOLDER_ID and either a refresh token or a service account, then restart.",
      ),
    )
  return {
    put: fail,
    get: async () => null,
    list: async () => [],
    update: async () => null,
    remove: fail,
    getState: async () => DEFAULT_STATE,
    setState: fail,
  }
}

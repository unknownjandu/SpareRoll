import { del, get, put, BlobPreconditionFailedError } from "@vercel/blob"

import { extensionFor, isSafeId } from "@/lib/ids"
import type { EventState, PhotoMeta, PhotoStore } from "@/lib/types"
import { StorageError } from "@/lib/store-local"

const MANIFEST = "spare-roll/manifest.json"
const STATE = "spare-roll/state.json"

async function readStream(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) chunks.push(value)
  }
  return Buffer.concat(chunks)
}

function isConflict(error: unknown): boolean {
  if (error instanceof BlobPreconditionFailedError) return true
  const message = error instanceof Error ? error.message : String(error)
  return /precondition|etag|already exists|conflict/i.test(message)
}

async function readJson<T>(pathname: string): Promise<{ value: T | null; etag: string | null }> {
  const result = await get(pathname, { access: "private", useCache: false })
  if (!result || result.statusCode !== 200 || !result.stream) return { value: null, etag: null }
  const body = await readStream(result.stream)
  return { value: JSON.parse(body.toString("utf8")) as T, etag: result.blob.etag }
}

async function writeJson(pathname: string, value: unknown, etag: string | null) {
  await put(pathname, JSON.stringify(value), {
    access: "private",
    contentType: "application/json",
    allowOverwrite: etag !== null,
    cacheControlMaxAge: 60,
    ...(etag ? { ifMatch: etag } : {}),
  })
}

async function mutateJson<T>(pathname: string, fallback: T, change: (current: T) => T): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const current = await readJson<T>(pathname)
    const next = change(current.value ?? fallback)
    try {
      await writeJson(pathname, next, current.etag)
      return next
    } catch (error) {
      lastError = error
      if (!isConflict(error) || attempt === 7) throw error
    }
  }
  throw lastError
}

function photoPath(meta: PhotoMeta): string {
  return `spare-roll/photos/${meta.id}.${extensionFor(meta.contentType)}`
}

export function createBlobStore(): PhotoStore {
  return {
    async put(meta, bytes) {
      if (!isSafeId(meta.id)) throw new Error("Invalid photo id.")
      const pathname = photoPath(meta)
      await put(pathname, bytes, {
        access: "private",
        contentType: meta.contentType,
        allowOverwrite: true,
        addRandomSuffix: false,
      })
      await mutateJson<PhotoMeta[]>(MANIFEST, [], (current) => {
        const list = Array.isArray(current) ? current : []
        if (list.some((item) => item.id === meta.id)) return list
        return [meta, ...list]
      })
    },
    async get(id) {
      if (!isSafeId(id)) return null
      const manifest = await readJson<PhotoMeta[]>(MANIFEST)
      const meta = (manifest.value ?? []).find((item) => item.id === id)
      if (!meta) return null
      const result = await get(photoPath(meta), { access: "private" })
      if (!result || result.statusCode !== 200 || !result.stream) return null
      return { meta, bytes: await readStream(result.stream) }
    },
    async list() {
      const manifest = await readJson<PhotoMeta[]>(MANIFEST)
      return Array.isArray(manifest.value) ? manifest.value : []
    },
    async update(id, patch) {
      if (!isSafeId(id)) return null
      let updated: PhotoMeta | null = null
      await mutateJson<PhotoMeta[]>(MANIFEST, [], (current) => {
        const list = Array.isArray(current) ? current : []
        return list.map((item) => {
          if (item.id !== id) return item
          updated = { ...item, hidden: patch.hidden }
          return updated
        })
      })
      return updated
    },
    async remove(id) {
      if (!isSafeId(id)) return
      const manifest = await readJson<PhotoMeta[]>(MANIFEST)
      const meta = (manifest.value ?? []).find((item) => item.id === id)
      if (meta) await del(photoPath(meta)).catch(() => undefined)
      await mutateJson<PhotoMeta[]>(MANIFEST, [], (current) => {
        const list = Array.isArray(current) ? current : []
        return list.filter((item) => item.id !== id)
      })
    },
    async getState() {
      try {
        const result = await readJson<EventState>(STATE)
        return { uploadsOpen: result.value?.uploadsOpen !== false }
      } catch (error) {
        throw new StorageError(error instanceof Error ? error.message : "Could not read the album state.")
      }
    },
    async setState(state) {
      await mutateJson<EventState>(STATE, { uploadsOpen: true }, () => ({
        uploadsOpen: state.uploadsOpen,
      }))
    },
  }
}

export type QueuedPhoto = {
  id: string
  guestId: string
  guestName: string
  device: string
  shot: number
  preview: string
  createdAt: number
  blob: Blob
}

const DB = "spare-roll"
const STORE = "queue"

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function items(): Promise<QueuedPhoto[]> {
  const db = await openDb()
  const rows = await requestToPromise(db.transaction(STORE, "readonly").objectStore(STORE).getAll())
  return (rows as QueuedPhoto[]).sort((a, b) => a.createdAt - b.createdAt)
}

async function remove(id: string) {
  const db = await openDb()
  await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).delete(id))
}

export async function queueCount(): Promise<number> {
  return (await items()).length
}

export async function enqueuePhoto(photo: QueuedPhoto) {
  const db = await openDb()
  await requestToPromise(db.transaction(STORE, "readwrite").objectStore(STORE).put(photo))
}

export type FlushResult = {
  pending: number
  taken: number | null
  limit: boolean
  closed: boolean
  error: string
}

let flushing = false

export async function flushQueue(): Promise<FlushResult> {
  if (flushing) {
    const pending = await queueCount()
    return { pending, taken: null, limit: false, closed: false, error: "" }
  }
  flushing = true
  let taken: number | null = null
  let finished = false
  try {
    for (const photo of await items()) {
      const form = new FormData()
      form.set("file", photo.blob, "photo.jpg")
      form.set("id", photo.id)
      form.set("guestId", photo.guestId)
      form.set("guestName", photo.guestName)
      form.set("device", photo.device)
      form.set("shot", String(photo.shot))
      form.set("preview", photo.preview)
      let response: Response
      try {
        response = await fetch("/api/photos", { method: "POST", body: form })
      } catch {
        return {
          pending: await queueCount(),
          taken,
          limit: false,
          closed: false,
          error: "Still sending. Keep this page open if you can.",
        }
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string; taken?: number; code?: string }
      if (response.status === 409 || body.code === "limit") {
        const rest = await items()
        for (const item of rest) await remove(item.id)
        return {
          pending: 0,
          taken: body.taken ?? taken,
          limit: true,
          closed: false,
          error: body.error || "This phone has used its roll.",
        }
      }
      if (response.status === 403 || body.code === "closed") {
        return {
          pending: await queueCount(),
          taken,
          limit: false,
          closed: true,
          error: body.error || "The hosts have closed the camera.",
        }
      }
      if (response.status === 400 || response.status === 413) {
        await remove(photo.id)
        return {
          pending: await queueCount(),
          taken,
          limit: false,
          closed: false,
          error: body.error || "That photo could not be saved.",
        }
      }
      if (!response.ok) {
        return {
          pending: await queueCount(),
          taken,
          limit: false,
          closed: false,
          error: "Still sending. Keep this page open if you can.",
        }
      }
      await remove(photo.id)
      if (typeof body.taken === "number") taken = body.taken
    }
    finished = true
  } finally {
    flushing = false
  }
  if (finished && (await queueCount()) > 0) {
    const rest = await flushQueue()
    return { ...rest, taken: rest.taken ?? taken }
  }
  return { pending: 0, taken, limit: false, closed: false, error: "" }
}

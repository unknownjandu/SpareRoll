import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import path from "node:path"

import { isSafeId } from "@/lib/ids"
import type { EventState, PhotoMeta, PhotoStore } from "@/lib/types"

const DEFAULT_STATE: EventState = { uploadsOpen: true }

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

function assertId(id: string) {
  if (!isSafeId(id)) throw new Error("Invalid photo id.")
}

async function readMeta(file: string): Promise<PhotoMeta | null> {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as PhotoMeta
    if (!parsed || typeof parsed !== "object" || !isSafeId(parsed.id)) return null
    return parsed
  } catch {
    return null
  }
}

export function createLocalStore(root: string): PhotoStore {
  const photos = path.resolve(root, "photos")
  const meta = path.resolve(root, "meta")
  const stateFile = path.resolve(root, "state.json")
  const lock = chainLock()

  async function ready() {
    await mkdir(photos, { recursive: true })
    await mkdir(meta, { recursive: true })
  }

  function photoPath(id: string) {
    assertId(id)
    const file = path.resolve(photos, id)
    if (!file.startsWith(photos + path.sep)) throw new Error("Invalid photo id.")
    return file
  }

  function metaPath(id: string) {
    assertId(id)
    const file = path.resolve(meta, `${id}.json`)
    if (!file.startsWith(meta + path.sep)) throw new Error("Invalid photo id.")
    return file
  }

  return {
    async put(record, bytes) {
      await lock(async () => {
        await ready()
        await writeFile(photoPath(record.id), bytes)
        await writeFile(metaPath(record.id), JSON.stringify(record))
      })
    },
    async get(id) {
      if (!isSafeId(id)) return null
      const record = await readMeta(metaPath(id)).catch(() => null)
      if (!record) return null
      try {
        const bytes = await readFile(photoPath(id))
        return { meta: record, bytes }
      } catch {
        return null
      }
    },
    async list() {
      await ready()
      const names = await readdir(meta).catch(() => [] as string[])
      const records: PhotoMeta[] = []
      for (const name of names) {
        if (!name.endsWith(".json")) continue
        const record = await readMeta(path.resolve(meta, name))
        if (record) records.push(record)
      }
      return records
    },
    async update(id, patch) {
      return lock(async () => {
        const current = await readMeta(metaPath(id))
        if (!current) return null
        const next = { ...current, hidden: patch.hidden }
        await writeFile(metaPath(id), JSON.stringify(next))
        return next
      })
    },
    async remove(id) {
      await lock(async () => {
        await rm(photoPath(id), { force: true })
        await rm(metaPath(id), { force: true })
      })
    },
    async getState() {
      try {
        const parsed = JSON.parse(await readFile(stateFile, "utf8")) as EventState
        return { uploadsOpen: parsed.uploadsOpen !== false }
      } catch {
        return DEFAULT_STATE
      }
    },
    async setState(state) {
      await lock(async () => {
        await ready()
        await writeFile(stateFile, JSON.stringify({ uploadsOpen: state.uploadsOpen }))
      })
    },
  }
}

export class StorageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "StorageError"
  }
}

const UNAVAILABLE = "Connect a private Vercel Blob store before photos can be kept on this deployment."

export function createUnavailableStore(): PhotoStore {
  const fail = () => Promise.reject(new StorageError(UNAVAILABLE))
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

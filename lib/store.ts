import { dataDirectory, readPublicConfig, storageMode } from "@/lib/config"
import { createBlobStore } from "@/lib/store-blob"
import { createLocalStore, createUnavailableStore } from "@/lib/store-local"
import type { PhotoStore } from "@/lib/types"

let singleton: PhotoStore | null = null
let singletonKey = ""

export function getStore(env: NodeJS.ProcessEnv = process.env): PhotoStore {
  const storage = storageMode(env)
  const directory = dataDirectory(env, storage)
  const key = `${storage}:${directory}`
  if (!singleton || singletonKey !== key) {
    singletonKey = key
    if (storage === "blob") singleton = createBlobStore()
    else if (storage === "unconfigured") singleton = createUnavailableStore()
    else singleton = createLocalStore(directory)
  }
  return singleton
}

export function resetStoreForTests() {
  singleton = null
  singletonKey = ""
}

export function appPaths(env: NodeJS.ProcessEnv = process.env) {
  const storage = storageMode(env)
  return { storage, dataDir: dataDirectory(env, storage), publicConfig: readPublicConfig(env) }
}

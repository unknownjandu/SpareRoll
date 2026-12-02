import { driveApiFromEnv } from "@/lib/drive-auth"
import { driveSettings } from "@/lib/settings"
import { createDriveStore, createUnavailableStore } from "@/lib/store-drive"
import type { PhotoStore } from "@/lib/types"

let singleton: PhotoStore | null = null
let singletonKey = ""

export function getStore(env: NodeJS.ProcessEnv = process.env): PhotoStore {
  const { folderId, issues } = driveSettings(env)
  const key = issues.length ? "unconfigured" : folderId
  if (!singleton || singletonKey !== key) {
    singletonKey = key
    const api = driveApiFromEnv(env)
    singleton = api ? createDriveStore(api) : createUnavailableStore()
  }
  return singleton
}

export function resetStoreForTests() {
  singleton = null
  singletonKey = ""
}


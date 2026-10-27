import { driveApiFromEnv, driveReady } from "@/lib/drive-auth"
import { readPublicConfig } from "@/lib/config"
import { createDriveStore, createUnavailableStore } from "@/lib/store-drive"
import type { PhotoStore } from "@/lib/types"

let singleton: PhotoStore | null = null
let singletonKey = ""

export function getStore(env: NodeJS.ProcessEnv = process.env): PhotoStore {
  const ready = driveReady(env)
  const key = ready ? `drive:${env.GOOGLE_DRIVE_FOLDER_ID || ""}` : "unconfigured"
  if (!singleton || singletonKey !== key) {
    singletonKey = key
    const api = ready ? driveApiFromEnv(env) : null
    singleton = api ? createDriveStore(api) : createUnavailableStore()
  }
  return singleton
}

export function resetStoreForTests() {
  singleton = null
  singletonKey = ""
}

export function appConfig(env: NodeJS.ProcessEnv = process.env) {
  return readPublicConfig(env)
}

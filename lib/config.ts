import type { FeedMode, PublicConfig, StorageMode } from "@/lib/types"
import { albumLayouts, layoutSetting, printLayouts, welcomeLayouts } from "@/lib/layouts"
import { driveSettings } from "@/lib/settings"

type Env = Record<string, string | undefined>

function flag(env: Env, name: string, fallback: boolean): boolean {
  const value = env[name]
  if (value === undefined || value.trim() === "") return fallback
  const normalized = value.trim().toLowerCase()
  if (["1", "true", "yes", "on"].includes(normalized)) return true
  if (["0", "false", "no", "off"].includes(normalized)) return false
  throw new Error(`Set ${name} to true or false in your event settings.`)
}

function shotsPerGuest(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return 10
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 500) {
    throw new Error("Set SHOTS_PER_GUEST to a whole number from 0 to 500.")
  }
  return parsed
}

function revealAt(value: string | undefined): string | null {
  if (value === undefined || value.trim() === "" || value.trim().toLowerCase() === "open") {
    return null
  }
  const time = value.trim()
  const date = time.slice(0, 10)
  const midnight = new Date(`${date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/i.test(time)
      || Number.isNaN(Date.parse(time)) || Number.isNaN(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== date) {
    throw new Error("Set REVEAL_AT to an ISO date and time with a timezone, or open.")
  }
  return time
}

export function isAlbumOpen(revealAtValue: string | null, now: number, feedMode: FeedMode): boolean {
  if (feedMode === "immediate") return true
  if (!revealAtValue) return true
  const opens = Date.parse(revealAtValue)
  return now >= opens
}

export function storageMode(env: Env): StorageMode {
  return driveSettings(env).issues.length ? "unconfigured" : "drive"
}

function storageNote(storage: StorageMode): string {
  if (storage === "drive") {
    return "Google Drive settings are present. Take a test photo to confirm folder access."
  }
  return "Google Drive is not connected yet. Set GOOGLE_DRIVE_FOLDER_ID plus a refresh token or a service account. Until then, photos cannot be saved."
}

export function readPublicConfig(env: Env, now = Date.now()): PublicConfig {
  const cameraMode = env.CAMERA_MODE?.trim().toLowerCase() || "inpage"
  const feedMode = env.FEED_MODE?.trim().toLowerCase() || "delayed"
  if (cameraMode !== "native" && cameraMode !== "inpage") throw new Error("Set CAMERA_MODE to inpage or native.")
  if (feedMode !== "immediate" && feedMode !== "delayed") throw new Error("Set FEED_MODE to delayed or immediate.")
  const reveal = revealAt(env.REVEAL_AT)
  const storage = storageMode(env)
  return {
    welcomeLayout: layoutSetting(env, "WELCOME_LAYOUT", welcomeLayouts),
    albumLayout: layoutSetting(env, "ALBUM_LAYOUT", albumLayouts),
    printLayout: layoutSetting(env, "PRINT_LAYOUT", printLayouts),
    eventName: env.EVENT_NAME?.trim() || "Event camera",
    tagline: env.EVENT_TAGLINE?.trim() ?? "",
    dateText: env.EVENT_DATE?.trim() ?? "",
    place: env.EVENT_PLACE?.trim() ?? "",
    shotsPerGuest: shotsPerGuest(env.SHOTS_PER_GUEST),
    askName: flag(env, "ASK_NAME", true),
    cameraMode,
    feedMode,
    revealAt: reveal,
    albumOpen: isAlbumOpen(reveal, now, feedMode),
    hostPasswordRequired: true,
    allowLibrary: flag(env, "ALLOW_LIBRARY", true),
    filmLook: flag(env, "FILM_LOOK", false),
    storage,
    storageNote: storageNote(storage),
  }
}

export const PUBLIC_CONFIG_KEYS = [
  "welcomeLayout",
  "albumLayout",
  "printLayout",
  "eventName",
  "tagline",
  "dateText",
  "place",
  "shotsPerGuest",
  "askName",
  "cameraMode",
  "feedMode",
  "revealAt",
  "albumOpen",
  "hostPasswordRequired",
  "allowLibrary",
  "filmLook",
  "storage",
  "storageNote",
] as const


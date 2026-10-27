import type { CameraMode, FeedMode, PublicConfig, StorageMode } from "@/lib/types"

const DEFAULT_NAME = "Alex & Jordan"
const DEFAULT_TAGLINE = "One roll for the whole table. The album opens when the hosts say."
const DEFAULT_DATE = "Saturday 14 June"
const DEFAULT_PLACE = "The walled garden"

type Env = Record<string, string | undefined>

function flag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback
  const normalized = value.trim().toLowerCase()
  if (["1", "true", "yes", "on"].includes(normalized)) return true
  if (["0", "false", "no", "off"].includes(normalized)) return false
  return fallback
}

function shotsPerGuest(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return 10
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) return 10
  return Math.min(parsed, 500)
}

function revealAt(value: string | undefined): string | null {
  if (value === undefined || value.trim() === "" || value.trim().toLowerCase() === "open") {
    return null
  }
  const parsed = Date.parse(value.trim())
  if (Number.isNaN(parsed)) return null
  return value.trim()
}

export function isAlbumOpen(revealAtValue: string | null, now: number, feedMode: FeedMode): boolean {
  if (feedMode === "immediate") return true
  if (!revealAtValue) return true
  const opens = Date.parse(revealAtValue)
  if (Number.isNaN(opens)) return true
  return now >= opens
}

export function storageMode(env: Env): StorageMode {
  const choice = (env.STORAGE || "auto").trim().toLowerCase()
  const hasBlob = Boolean(env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID)
  if (choice === "blob") return hasBlob ? "blob" : "unconfigured"
  if (hasBlob && choice !== "local") return "blob"
  if (env.VERCEL) return "ephemeral"
  return "local"
}

export function dataDirectory(env: Env, storage: StorageMode): string {
  if (storage === "ephemeral") {
    const requested = env.DATA_DIR?.trim()
    if (requested && requested.startsWith("/tmp/")) return requested
    return "/tmp/spare-roll"
  }
  return env.DATA_DIR?.trim() || ".data"
}

function storageNote(storage: StorageMode): string {
  if (storage === "blob") {
    return "Photos are kept in a private Vercel Blob store connected to this deployment. The store id and token stay in the host settings and are not shown here."
  }
  if (storage === "ephemeral") {
    return "This deployment has no private Blob store yet, so photos can disappear when the server sleeps. Connect a private Blob store, or run the app on your own machine, before the real event."
  }
  if (storage === "unconfigured") {
    return "Storage is set to Blob, but no store is connected. Add a private Vercel Blob store in the host settings. Nothing is saved until then."
  }
  return "Photos are kept in a folder on the machine running this app. They are not sent to Google Drive, and this project does not contain a Drive link."
}

export function readPublicConfig(env: Env, now = Date.now()): PublicConfig {
  const cameraMode: CameraMode = env.CAMERA_MODE?.trim().toLowerCase() === "native" ? "native" : "inpage"
  const feedMode: FeedMode = env.FEED_MODE?.trim().toLowerCase() === "immediate" ? "immediate" : "delayed"
  const reveal = revealAt(env.REVEAL_AT)
  const storage = storageMode(env)
  return {
    eventName: env.EVENT_NAME?.trim() || DEFAULT_NAME,
    tagline: env.EVENT_TAGLINE?.trim() || DEFAULT_TAGLINE,
    dateText: env.EVENT_DATE?.trim() || DEFAULT_DATE,
    place: env.EVENT_PLACE?.trim() || DEFAULT_PLACE,
    shotsPerGuest: shotsPerGuest(env.SHOTS_PER_GUEST),
    askName: flag(env.ASK_NAME, true),
    cameraMode,
    feedMode,
    revealAt: reveal,
    albumOpen: isAlbumOpen(reveal, now, feedMode),
    hostPasswordRequired: Boolean(env.HOST_PASSWORD && env.HOST_PASSWORD.length > 0),
    allowLibrary: flag(env.ALLOW_LIBRARY, true),
    filmLook: flag(env.FILM_LOOK, false),
    storage,
    storageNote: storageNote(storage),
  }
}

export const PUBLIC_CONFIG_KEYS = [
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

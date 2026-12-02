import type { AlbumLayout, PrintLayout, WelcomeLayout } from "@/lib/layouts"

export type CameraMode = "inpage" | "native"
export type FeedMode = "delayed" | "immediate"
export type StorageMode = "drive" | "unconfigured"
export type ImageType = "image/jpeg" | "image/png" | "image/webp"

export type PhotoMeta = {
  id: string
  createdAt: number
  guestId: string
  guestName: string
  device: string
  shot: number
  hidden: boolean
  bytes: number
  contentType: ImageType
  preview: string
  sample: boolean
  driveFileId?: string
  folderId?: string
}

export type EventState = {
  uploadsOpen: boolean
}

export type PublicConfig = {
  welcomeLayout: WelcomeLayout
  albumLayout: AlbumLayout
  printLayout: PrintLayout
  eventName: string
  tagline: string
  dateText: string
  place: string
  shotsPerGuest: number
  askName: boolean
  cameraMode: CameraMode
  feedMode: FeedMode
  revealAt: string | null
  albumOpen: boolean
  hostPasswordRequired: boolean
  allowLibrary: boolean
  filmLook: boolean
  storage: StorageMode
  storageNote: string
}

export type RuntimeConfig = PublicConfig & {
  uploadsOpen: boolean
}

export type PublicPhoto = {
  id: string
  createdAt: number
  guestName: string
  device: string
  hidden: boolean
  sample: boolean
}

export type AlbumView = {
  open: boolean
  revealAt: string | null
  count: number
  cameras: number
  photos: PublicPhoto[]
  previews: string[]
  you: { taken: number } | null
  host: boolean
  uploadsOpen: boolean
}

export type SaveResult =
  | { ok: true; meta: PhotoMeta; duplicate: boolean; taken: number }
  | { ok: false; status: number; error: string; code: string }

export type PhotoStore = {
  put(meta: PhotoMeta, bytes: Buffer, shotsPerGuest?: number): Promise<SaveResult>
  get(id: string): Promise<{ meta: PhotoMeta; bytes: Buffer } | null>
  list(): Promise<PhotoMeta[]>
  update(id: string, patch: { hidden: boolean }): Promise<PhotoMeta | null>
  remove(id: string): Promise<void>
  getState(): Promise<EventState>
  setState(state: EventState): Promise<void>
}


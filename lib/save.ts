import { cleanPreview, cleanText, isSafeId, sniffImage } from "@/lib/ids"
import type { PhotoMeta, PhotoStore, PublicConfig, SaveResult } from "@/lib/types"

const MAX_BYTES = 3_500_000

export type SaveInput = {
  id: string
  guestId: string
  guestName: string
  device: string
  shot: number
  preview: string
  bytes: Buffer
  sample?: boolean
  now?: number
}

export async function saveGuestPhoto(
  store: PhotoStore,
  config: Pick<PublicConfig, "shotsPerGuest">,
  input: SaveInput,
): Promise<SaveResult> {
  if (!isSafeId(input.id) || !isSafeId(input.guestId)) {
    return { ok: false, status: 400, code: "invalid", error: "That photo could not be tied to a camera." }
  }
  const contentType = sniffImage(input.bytes)
  if (!contentType) {
    return {
      ok: false,
      status: 400,
      code: "type",
      error: "That file is not a JPEG, PNG, or WebP photo.",
    }
  }
  if (input.bytes.length > MAX_BYTES) {
    return {
      ok: false,
      status: 413,
      code: "size",
      error: "That photo is too large to send. Try again a little closer to the subject.",
    }
  }
  const meta: PhotoMeta = {
    id: input.id,
    createdAt: input.now ?? Date.now(),
    guestId: input.guestId,
    guestName: cleanText(input.guestName, 40),
    device: cleanText(input.device, 40) || "Phone",
    shot: Number.isFinite(input.shot) ? Math.max(0, Math.floor(input.shot)) : 0,
    hidden: false,
    bytes: input.bytes.length,
    contentType,
    preview: cleanPreview(input.preview),
    sample: Boolean(input.sample),
  }
  return store.put(meta, input.bytes, config.shotsPerGuest)
}


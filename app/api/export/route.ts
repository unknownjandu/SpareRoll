import { zipSync } from "fflate"

import { isHost } from "@/lib/auth"
import { extensionFor, slugName } from "@/lib/ids"
import { json, storageFailure } from "@/lib/http"
import { loadPublicConfig } from "@/lib/runtime"
import { getStore } from "@/lib/store"

export async function GET() {
  if (!(await isHost())) return json({ error: "The host password is required for that." }, 401)
  try {
    const config = await loadPublicConfig()
    const photos = (await getStore().list()).filter((meta) => !meta.hidden)
    photos.sort((a, b) => a.createdAt - b.createdAt)
    const files: Record<string, Uint8Array> = {}
    if (photos.length === 0) {
      files["README.txt"] = new TextEncoder().encode("No photos to download yet.\n")
    }
    for (const [index, meta] of photos.entries()) {
      const stored = await getStore().get(meta.id)
      if (!stored) continue
      const who = slugName(meta.guestName || meta.device || "guest")
      const name = `${String(index + 1).padStart(3, "0")}-${who}-${meta.id.slice(0, 8)}.${extensionFor(meta.contentType)}`
      files[name] = new Uint8Array(stored.bytes)
    }
    const zipped = zipSync(files)
    const filename = `${slugName(config.eventName)}-photos.zip`
    return new Response(new Uint8Array(zipped), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    })
  } catch (error) {
    return storageFailure(error)
  }
}

import { isHost } from "@/lib/auth"
import { presentAlbum } from "@/lib/album"
import { isSafeId } from "@/lib/ids"
import { json, storageFailure } from "@/lib/http"
import { loadPublicConfig } from "@/lib/runtime"
import { saveGuestPhoto } from "@/lib/save"
import { getStore } from "@/lib/store"

export async function GET(request: Request) {
  try {
    const config = await loadPublicConfig()
    const store = getStore()
    const [metas, state, host] = await Promise.all([store.list(), store.getState(), isHost()])
    const guestId = new URL(request.url).searchParams.get("guestId")
    return json(
      presentAlbum(metas, {
        albumOpen: config.albumOpen,
        host,
        revealAt: config.revealAt,
        guestId: guestId && isSafeId(guestId) ? guestId : null,
        uploadsOpen: state.uploadsOpen,
      }),
    )
  } catch (error) {
    return storageFailure(error)
  }
}

export async function POST(request: Request) {
  try {
    const config = await loadPublicConfig()
    if (config.storage === "unconfigured") return json({ error: "Photo storage needs setup." }, 503)
    const store = getStore()
    if (!(await store.getState()).uploadsOpen) {
      return json({ error: "The hosts have closed the camera.", code: "closed" }, 403)
    }
    const form = await request.formData()
    const file = form.get("file")
    if (!(file instanceof File)) {
      return json({ error: "Choose a photo to send.", code: "invalid" }, 400)
    }
    const saved = await saveGuestPhoto(store, config, {
      id: String(form.get("id") ?? ""),
      guestId: String(form.get("guestId") ?? ""),
      guestName: config.askName ? String(form.get("guestName") ?? "") : "",
      device: String(form.get("device") ?? ""),
      shot: Number(form.get("shot") ?? 0),
      preview: String(form.get("preview") ?? ""),
      bytes: Buffer.from(await file.arrayBuffer()),
    })
    if (!saved.ok) return json({ error: saved.error, code: saved.code }, saved.status)
    return json({ ok: true, id: saved.meta.id, taken: saved.taken, duplicate: saved.duplicate })
  } catch (error) {
    return storageFailure(error)
  }
}


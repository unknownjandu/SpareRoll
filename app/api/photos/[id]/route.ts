import { isHost } from "@/lib/auth"
import { extensionFor, isSafeId } from "@/lib/ids"
import { json, storageFailure } from "@/lib/http"
import { loadPublicConfig } from "@/lib/runtime"
import { getStore } from "@/lib/store"

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: Context) {
  const { id } = await context.params
  if (!isSafeId(id)) return new Response("Not found", { status: 404 })
  try {
    const [config, host, photo] = await Promise.all([
      loadPublicConfig(),
      isHost(),
      getStore().get(id),
    ])
    if (!photo) return new Response("Not found", { status: 404 })
    if (photo.meta.hidden && !host) return new Response("Not found", { status: 404 })
    if (!config.albumOpen && !host) return new Response("Not found", { status: 404 })
    return new Response(new Uint8Array(photo.bytes), {
      headers: {
        "Content-Type": photo.meta.contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
        "Content-Disposition": `inline; filename="${id}.${extensionFor(photo.meta.contentType)}"`,
      },
    })
  } catch (error) {
    return storageFailure(error)
  }
}

export async function DELETE(_request: Request, context: Context) {
  if (!(await isHost())) return json({ error: "The host password is required for that." }, 401)
  const { id } = await context.params
  if (!isSafeId(id)) return json({ error: "That photo was not found." }, 404)
  try {
    await getStore().remove(id)
    return json({ ok: true })
  } catch (error) {
    return storageFailure(error)
  }
}

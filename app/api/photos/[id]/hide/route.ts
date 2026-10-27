import { isHost } from "@/lib/auth"
import { isSafeId } from "@/lib/ids"
import { json, storageFailure } from "@/lib/http"
import { getStore } from "@/lib/store"

type Context = { params: Promise<{ id: string }> }

export async function POST(request: Request, context: Context) {
  if (!(await isHost())) return json({ error: "The host password is required for that." }, 401)
  const { id } = await context.params
  if (!isSafeId(id)) return json({ error: "That photo was not found." }, 404)
  const body = (await request.json().catch(() => null)) as { hidden?: unknown } | null
  if (!body || typeof body.hidden !== "boolean") {
    return json({ error: "Say whether the photo should be hidden." }, 400)
  }
  try {
    const updated = await getStore().update(id, { hidden: body.hidden })
    if (!updated) return json({ error: "That photo was not found." }, 404)
    return json({ ok: true, hidden: updated.hidden })
  } catch (error) {
    return storageFailure(error)
  }
}

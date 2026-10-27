import { isHost } from "@/lib/auth"
import { json, storageFailure } from "@/lib/http"
import { getStore } from "@/lib/store"

export async function POST(request: Request) {
  if (!(await isHost())) return json({ error: "The host password is required for that." }, 401)
  const body = (await request.json().catch(() => null)) as { uploadsOpen?: unknown } | null
  if (!body || typeof body.uploadsOpen !== "boolean") {
    return json({ error: "Say whether the camera should be open." }, 400)
  }
  try {
    await getStore().setState({ uploadsOpen: body.uploadsOpen })
    return json({ ok: true, uploadsOpen: body.uploadsOpen })
  } catch (error) {
    return storageFailure(error)
  }
}

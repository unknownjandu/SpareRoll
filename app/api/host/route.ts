import { clearHostCookie, isHost, passwordMatches, requestIsSecure, setHostCookie } from "@/lib/auth"
import { json } from "@/lib/http"
import { hostPassword } from "@/lib/settings"

export async function GET() {
  return json({ required: true, ok: await isHost() })
}

export async function POST(request: Request) {
  const expected = hostPassword()
  if (!expected) return json({ error: "Set HOST_PASSWORD in the event settings to enable the host desk." }, 503)
  const body = (await request.json().catch(() => null)) as { password?: unknown } | null
  const provided = typeof body?.password === "string" ? body.password : ""
  if (!passwordMatches(provided, expected)) {
    return json({ error: "That password does not match." }, 401)
  }
  await setHostCookie(expected, requestIsSecure(request))
  return json({ ok: true, required: true })
}

export async function DELETE() {
  await clearHostCookie()
  return json({ ok: true })
}


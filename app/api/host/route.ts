import { clearHostCookie, isHost, passwordMatches, requestIsSecure, setHostCookie } from "@/lib/auth"
import { json } from "@/lib/http"

export async function GET() {
  const required = Boolean(process.env.HOST_PASSWORD)
  return json({ required, ok: await isHost() })
}

export async function POST(request: Request) {
  const expected = process.env.HOST_PASSWORD ?? ""
  if (!expected) return json({ ok: true, required: false })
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

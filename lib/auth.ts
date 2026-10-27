import { createHmac, timingSafeEqual } from "node:crypto"

import { cookies } from "next/headers"

const COOKIE = "spare_roll_host"

export function hostToken(password: string): string {
  return createHmac("sha256", "spare-roll-host-v1").update(password).digest("base64url")
}

export function passwordMatches(provided: string, expected: string): boolean {
  const left = Buffer.from(hostToken(provided))
  const right = Buffer.from(hostToken(expected))
  return left.length === right.length && timingSafeEqual(left, right)
}

export async function isHost(env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
  const password = env.HOST_PASSWORD ?? ""
  if (!password) return true
  const jar = await cookies()
  const got = jar.get(COOKIE)?.value ?? ""
  const expected = hostToken(password)
  if (got.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected))
}

export async function setHostCookie(password: string, secure: boolean) {
  const jar = await cookies()
  jar.set(COOKIE, hostToken(password), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  })
}

export async function clearHostCookie() {
  const jar = await cookies()
  jar.delete(COOKIE)
}

export function requestIsSecure(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https"
  return new URL(request.url).protocol === "https:"
}

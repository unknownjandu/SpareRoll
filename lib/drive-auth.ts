import { JWT, OAuth2Client } from "google-auth-library"

import { createHttpDriveApi, type DriveApi } from "@/lib/drive-client"

type Env = Record<string, string | undefined>

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive"

export function isFolderId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{10,128}$/.test(value)
}

export function driveFolderId(env: Env): string | null {
  const id = env.GOOGLE_DRIVE_FOLDER_ID?.trim() || ""
  return isFolderId(id) ? id : null
}

function serviceAccount(env: Env): { email: string; key: string } | null {
  const raw = env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()
  if (raw) {
    try {
      const parsed = JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8")) as {
        client_email?: string
        private_key?: string
      }
      if (parsed.client_email && parsed.private_key) {
        return { email: parsed.client_email, key: parsed.private_key.replace(/\\n/g, "\n") }
      }
    } catch {
      return null
    }
  }
  const email = env.GOOGLE_CLIENT_EMAIL?.trim()
  const key = env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim()
  if (email && key) return { email, key }
  return null
}

export function driveReady(env: Env): boolean {
  if (!driveFolderId(env)) return false
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REFRESH_TOKEN) return true
  return Boolean(serviceAccount(env))
}

export async function driveAccessToken(env: Env = process.env): Promise<string> {
  const oauth =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REFRESH_TOKEN
      ? new OAuth2Client(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET)
      : null
  if (oauth && env.GOOGLE_REFRESH_TOKEN) {
    oauth.setCredentials({ refresh_token: env.GOOGLE_REFRESH_TOKEN })
    const result = await oauth.getAccessToken()
    if (!result.token) throw new Error("Google did not issue an access token. Run npm run drive:login again.")
    return result.token
  }
  const account = serviceAccount(env)
  if (!account) throw new Error("Google Drive credentials are missing.")
  const jwt = new JWT({
    email: account.email,
    key: account.key,
    scopes: [DRIVE_SCOPE],
  })
  const result = await jwt.getAccessToken()
  if (!result.token) throw new Error("Google did not issue an access token for the service account.")
  return result.token
}

export function driveApiFromEnv(env: Env = process.env): DriveApi | null {
  const folderId = driveFolderId(env)
  if (!folderId || !driveReady(env)) return null
  return createHttpDriveApi(folderId, () => driveAccessToken(env))
}

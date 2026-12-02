import { JWT, OAuth2Client } from "google-auth-library"

import { createHttpDriveApi } from "@/lib/drive-client"
import { DRIVE_SCOPE, driveSettings } from "@/lib/settings"

export function driveApiFromEnv(env: NodeJS.ProcessEnv = process.env) {
  const { credentials, folderId, issues } = driveSettings(env)
  if (!credentials || issues.length) return null
  let client: OAuth2Client
  if (credentials.kind === "oauth") {
    client = new OAuth2Client(credentials.clientId, credentials.clientSecret)
    client.setCredentials({ refresh_token: credentials.refreshToken })
  } else {
    client = new JWT({ email: credentials.email, key: credentials.key, scopes: [DRIVE_SCOPE] })
  }
  return createHttpDriveApi(folderId, async () => {
    const { token } = await client.getAccessToken()
    if (!token) throw new Error("Google did not issue an access token.")
    return token
  })
}


type Environment = Record<string, string | undefined>

export function hostPassword(env: Environment = process.env): string | null {
  return env.HOST_PASSWORD?.trim() ? env.HOST_PASSWORD : null
}

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive"

export function driveSettings(env: Environment) {
  const folderId = env.GOOGLE_DRIVE_FOLDER_ID?.trim() || ""
  const clientId = env.GOOGLE_CLIENT_ID?.trim() || ""
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || ""
  const refreshToken = env.GOOGLE_REFRESH_TOKEN?.trim() || ""
  let email = env.GOOGLE_CLIENT_EMAIL?.trim()
  let key = env.GOOGLE_PRIVATE_KEY?.trim()
  const raw = env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()
  let credentialIssue = ""
  if (raw && !(clientId && clientSecret && refreshToken)) {
    try {
      const account = JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"))
      email = typeof account?.client_email === "string" ? account.client_email.trim() : ""
      key = typeof account?.private_key === "string" ? account.private_key.trim() : ""
      if (!email || !key) throw new Error()
    } catch {
      credentialIssue = "GOOGLE_SERVICE_ACCOUNT_JSON must contain client_email and private_key."
    }
  }
  const credentials = clientId && clientSecret && refreshToken
    ? { kind: "oauth" as const, clientId, clientSecret, refreshToken }
    : email && key && !credentialIssue
      ? { kind: "service" as const, email, key: key.replace(/\\n/g, "\n") }
      : null
  const issues: string[] = []
  if (!/^[a-zA-Z0-9_-]{10,128}$/.test(folderId)) {
    issues.push("Set GOOGLE_DRIVE_FOLDER_ID to the folder ID from its Drive URL.")
  }
  if (!credentials) {
    issues.push(credentialIssue || "Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN, or use the service account settings in .env.example.")
  }
  return { folderId, credentials, issues }
}


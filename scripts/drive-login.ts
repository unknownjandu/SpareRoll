import { readFileSync } from "node:fs"
import { createServer } from "node:http"

import { OAuth2Client } from "google-auth-library"

try {
  const text = readFileSync(".env.local", "utf8")
  for (const line of text.split("\n")) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const cut = trimmed.indexOf("=")
    if (cut <= 0) continue
    const key = trimmed.slice(0, cut)
    const value = trimmed.slice(cut + 1).replace(/^['"]|['"]$/g, "")
    if (!process.env[key]) process.env[key] = value
  }
} catch {
  // .env.local is optional if the Google keys are already in the environment.
}

const SCOPE = "https://www.googleapis.com/auth/drive"
const PORT = 48721
const REDIRECT = `http://127.0.0.1:${PORT}/oauth2callback`

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) {
    console.error(`Set ${name} in .env.local first. See .env.example.`)
    process.exit(1)
  }
  return value
}

const client = new OAuth2Client(required("GOOGLE_CLIENT_ID"), required("GOOGLE_CLIENT_SECRET"), REDIRECT)
const url = client.generateAuthUrl({
  access_type: "offline",
  prompt: "consent",
  scope: [SCOPE],
})

const server = createServer(async (request, response) => {
  try {
    const incoming = new URL(request.url || "/", `http://127.0.0.1:${PORT}`)
    if (incoming.pathname !== "/oauth2callback") {
      response.writeHead(404)
      response.end("Not found")
      return
    }
    const error = incoming.searchParams.get("error")
    if (error) throw new Error(error)
    const code = incoming.searchParams.get("code")
    if (!code) throw new Error("Google did not send an auth code.")
    const { tokens } = await client.getToken(code)
    if (!tokens.refresh_token) {
      throw new Error("Google did not send a refresh token. Remove this app from your Google account permissions and try again.")
    }
    client.setCredentials(tokens)
    const access = tokens.access_token
    if (!access) throw new Error("Google did not send an access token.")
    const created = await fetch("https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: process.env.EVENT_NAME ? `${process.env.EVENT_NAME} photos` : "Wedding photos",
        mimeType: "application/vnd.google-apps.folder",
      }),
    })
    const folder = (await created.json()) as { id?: string; error?: { message?: string } }
    if (!created.ok || !folder.id) {
      throw new Error(folder.error?.message || "Could not create the Drive folder.")
    }
    const body = [
      "Google Drive is connected.",
      "",
      "Put these in .env.local and in the Vercel project settings. Do not commit them.",
      "",
      `GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`,
      `GOOGLE_DRIVE_FOLDER_ID=${folder.id}`,
      "",
      "You can close this tab.",
    ].join("\n")
    response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" })
    response.end(body)
    console.log(body)
    server.close()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" })
    response.end(message)
    console.error(message)
    server.close()
    process.exitCode = 1
  }
})

server.listen(PORT, "127.0.0.1", () => {
  console.log("Open this address, signed in as the Google account that should own the wedding folder:")
  console.log(url)
})

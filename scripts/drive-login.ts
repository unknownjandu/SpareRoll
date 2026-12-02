import { randomBytes } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { loadEnvConfig } from "@next/env"
import { OAuth2Client } from "google-auth-library"

import { DRIVE_SCOPE } from "../lib/settings"

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production")

const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
if (!clientId || !clientSecret) {
  console.error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local. See .env.example.")
  process.exit(1)
}
const existingFolder = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim()
const eventName = process.env.EVENT_NAME?.trim() || "Event camera"
const state = randomBytes(32).toString("hex")
const client = new OAuth2Client(clientId, clientSecret)
let redirect: string
let exchanging = false

const server = createServer(async (request, response) => {
  response.setHeader("Content-Type", "text/plain; charset=utf-8")
  response.setHeader("Cache-Control", "no-store")
  const incoming = new URL(request.url || "/", redirect)
  if (incoming.pathname !== "/oauth2callback") {
    response.writeHead(404).end()
    return
  }
  if (incoming.searchParams.get("state") !== state || exchanging) {
    response.writeHead(400).end("Invalid login session. Use the address printed in your terminal.")
    return
  }
  exchanging = true
  try {
    const code = incoming.searchParams.get("code")
    if (!code) throw new Error("Sign-in was cancelled or Google did not send a code.")
    const { tokens } = await client.getToken({ code, redirect_uri: redirect }).catch(() => {
      throw new Error("Google could not complete sign-in. Check the Desktop client settings and try again.")
    })
    if (!tokens.refresh_token || !tokens.access_token) throw new Error("Google did not issue offline access. Revoke the old grant and run drive:login again.")
    const headers = { Authorization: `Bearer ${tokens.access_token}`, "Content-Type": "application/json" }
    const folderType = "application/vnd.google-apps.folder"
    const files = "https://www.googleapis.com/drive/v3/files"
    const result = existingFolder
      ? await fetch(`${files}/${encodeURIComponent(existingFolder)}?fields=id,mimeType,trashed,capabilities(canAddChildren)&supportsAllDrives=true`, { headers })
      : await fetch(`${files}?fields=id,mimeType`, {
          method: "POST", headers,
          body: JSON.stringify({ name: `${eventName} photos`, mimeType: folderType }),
        })
    if (!result.ok) throw new Error("Google Drive refused the folder request. Check the Drive API, folder ID and account access.")
    const folder = await result.json()
    if (!folder.id || folder.mimeType !== folderType || folder.trashed || (existingFolder && !folder.capabilities?.canAddChildren)) {
      throw new Error("Choose a writable Google Drive folder.")
    }
    console.log(`Copy these settings to .env.local and keep them private:\nGOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\nGOOGLE_DRIVE_FOLDER_ID=${folder.id}`)
    response.end("Google Drive setup finished. Return to the terminal for your settings.")
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Google Drive setup failed.")
    response.writeHead(400).end("Google Drive setup failed. See the terminal.")
    process.exitCode = 1
  } finally {
    server.close()
  }
})

server.listen(0, "127.0.0.1", () => {
  const { port } = server.address() as AddressInfo
  redirect = `http://127.0.0.1:${port}/oauth2callback`
  const url = client.generateAuthUrl({
    redirect_uri: redirect, access_type: "offline", prompt: "consent", state,
    scope: [existingFolder ? DRIVE_SCOPE : `${DRIVE_SCOPE}.file`],
  })
  console.log("Open this address on this computer and sign in to the Google account for the event:")
  console.log(url)
})


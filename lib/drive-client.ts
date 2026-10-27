export type DriveFile = {
  id: string
  name: string
  mimeType: string
  etag?: string
}

export class DriveConflictError extends Error {
  constructor() {
    super("Drive file changed while saving.")
    this.name = "DriveConflictError"
  }
}

export type DriveApi = {
  folderId: string
  findByName(parentId: string, name: string): Promise<DriveFile | null>
  mkdir(parentId: string, name: string): Promise<DriveFile>
  rename(fileId: string, name: string): Promise<void>
  upload(
    parentId: string,
    name: string,
    mimeType: string,
    bytes: Buffer,
    appProperties: Record<string, string>,
  ): Promise<DriveFile>
  download(fileId: string): Promise<Buffer | null>
  readText(fileId: string): Promise<{ text: string; etag: string } | null>
  writeText(
    parentId: string,
    name: string,
    text: string,
    existing?: { id: string; etag: string },
  ): Promise<{ id: string; etag: string }>
  remove(fileId: string): Promise<void>
}

const API = "https://www.googleapis.com/drive/v3"
const UPLOAD = "https://www.googleapis.com/upload/drive/v3"
const FIELDS = "id,name,mimeType,etag"

function escapeQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")
}

async function driveJson(token: string, url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${token}`)
  const response = await fetch(url, { ...init, headers })
  if (response.status === 412) throw new DriveConflictError()
  if (response.status === 404) return null
  if (!response.ok) {
    const body = await response.text().catch(() => "")
    if (response.status === 401 || response.status === 403) {
      throw new Error("Google Drive refused access. Check the connected Google account and that the Drive API is enabled.")
    }
    throw new Error(`Google Drive returned ${response.status}${body ? `: ${body.slice(0, 180)}` : ""}`)
  }
  if (response.status === 204) return { status: 204, json: null, etag: response.headers.get("etag") }
  return { status: response.status, json: await response.json(), etag: response.headers.get("etag") }
}

export function createHttpDriveApi(folderId: string, token: () => Promise<string>): DriveApi {
  return {
    folderId,
    async findByName(parentId, name) {
      const access = await token()
      const query = `'${escapeQuery(parentId)}' in parents and name = '${escapeQuery(name)}' and trashed = false`
      const url = `${API}/files?q=${encodeURIComponent(query)}&spaces=drive&pageSize=1&fields=files(${FIELDS})&supportsAllDrives=true&includeItemsFromAllDrives=true`
      const result = await driveJson(access, url)
      const files = (result?.json as { files?: DriveFile[] } | null)?.files ?? []
      return files[0] ?? null
    },
    async mkdir(parentId, name) {
      const access = await token()
      const result = await driveJson(access, `${API}/files?fields=${FIELDS}&supportsAllDrives=true`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          mimeType: "application/vnd.google-apps.folder",
          parents: [parentId],
        }),
      })
      if (!result?.json) throw new Error("Google Drive did not create the guest folder.")
      return result.json as DriveFile
    },
    async rename(fileId, name) {
      const access = await token()
      await driveJson(access, `${API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      })
    },
    async upload(parentId, name, mimeType, bytes, appProperties) {
      const access = await token()
      const boundary = `spare-roll-${Date.now().toString(16)}`
      const meta = JSON.stringify({
        name,
        parents: [parentId],
        mimeType,
        appProperties,
      })
      const head = Buffer.from(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      )
      const tail = Buffer.from(`\r\n--${boundary}--`)
      const body = Buffer.concat([head, bytes, tail])
      const result = await driveJson(
        access,
        `${UPLOAD}/files?uploadType=multipart&fields=${FIELDS}&supportsAllDrives=true`,
        {
          method: "POST",
          headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
          body,
        },
      )
      if (!result?.json) throw new Error("Google Drive did not keep the photo.")
      return result.json as DriveFile
    },
    async download(fileId) {
      const access = await token()
      const response = await fetch(`${API}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`, {
        headers: { Authorization: `Bearer ${access}` },
      })
      if (response.status === 404) return null
      if (!response.ok) throw new Error("Google Drive could not read that photo.")
      return Buffer.from(await response.arrayBuffer())
    },
    async readText(fileId) {
      const access = await token()
      const meta = await driveJson(
        access,
        `${API}/files/${encodeURIComponent(fileId)}?fields=${FIELDS}&supportsAllDrives=true`,
      )
      if (!meta?.json) return null
      const file = meta.json as DriveFile
      const bytes = await this.download(fileId)
      if (!bytes) return null
      return { text: bytes.toString("utf8"), etag: file.etag || meta.etag || "" }
    },
    async writeText(parentId, name, text, existing) {
      const access = await token()
      const bytes = Buffer.from(text, "utf8")
      if (existing) {
        const response = await fetch(
          `${UPLOAD}/files/${encodeURIComponent(existing.id)}?uploadType=media&fields=${FIELDS}&supportsAllDrives=true`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${access}`,
              "Content-Type": "application/json",
              ...(existing.etag ? { "If-Match": existing.etag } : {}),
            },
            body: bytes,
          },
        )
        if (response.status === 412) throw new DriveConflictError()
        if (!response.ok) throw new Error("Google Drive did not save the album index.")
        const file = (await response.json()) as DriveFile
        return { id: file.id, etag: file.etag || "" }
      }
      const created = await this.upload(parentId, name, "application/json", bytes, { role: "index" })
      return { id: created.id, etag: created.etag || "" }
    },
    async remove(fileId) {
      const access = await token()
      await driveJson(access, `${API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`, {
        method: "DELETE",
      })
    },
  }
}

export function createMemoryDriveApi(folderId = "root-folder"): DriveApi {
  type Row = { file: DriveFile; parentId: string; bytes: Buffer; appProperties: Record<string, string> }
  const files = new Map<string, Row>()
  let n = 1
  const root: Row = {
    file: { id: folderId, name: "Wedding photos", mimeType: "application/vnd.google-apps.folder", etag: "1" },
    parentId: "",
    bytes: Buffer.alloc(0),
    appProperties: {},
  }
  files.set(folderId, root)

  function bump(row: Row) {
    const etag = String(Number(row.file.etag || "0") + 1)
    row.file = { ...row.file, etag }
    return row
  }

  return {
    folderId,
    async findByName(parentId, name) {
      for (const row of files.values()) {
        if (row.parentId === parentId && row.file.name === name) return row.file
      }
      return null
    },
    async mkdir(parentId, name) {
      const id = `folder${n++}`
      const row: Row = {
        file: { id, name, mimeType: "application/vnd.google-apps.folder", etag: "1" },
        parentId,
        bytes: Buffer.alloc(0),
        appProperties: {},
      }
      files.set(id, row)
      return row.file
    },
    async rename(fileId, name) {
      const row = files.get(fileId)
      if (!row) return
      row.file = { ...row.file, name }
      bump(row)
    },
    async upload(parentId, name, mimeType, bytes, appProperties) {
      const id = `file${n++}`
      const row: Row = {
        file: { id, name, mimeType, etag: "1" },
        parentId,
        bytes: Buffer.from(bytes),
        appProperties: { ...appProperties },
      }
      files.set(id, row)
      return row.file
    },
    async download(fileId) {
      const row = files.get(fileId)
      return row ? Buffer.from(row.bytes) : null
    },
    async readText(fileId) {
      const row = files.get(fileId)
      if (!row) return null
      return { text: row.bytes.toString("utf8"), etag: row.file.etag || "1" }
    },
    async writeText(parentId, name, text, existing) {
      const bytes = Buffer.from(text, "utf8")
      if (existing) {
        const row = files.get(existing.id)
        if (!row) throw new Error("Missing album index.")
        if (existing.etag && row.file.etag && existing.etag !== row.file.etag) throw new DriveConflictError()
        row.bytes = bytes
        bump(row)
        return { id: row.file.id, etag: row.file.etag || "1" }
      }
      return this.upload(parentId, name, "application/json", bytes, { role: "index" }).then((file) => ({
        id: file.id,
        etag: file.etag || "1",
      }))
    },
    async remove(fileId) {
      files.delete(fileId)
    },
  }
}

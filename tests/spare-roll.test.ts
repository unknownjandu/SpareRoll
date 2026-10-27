import assert from "node:assert/strict"
import test from "node:test"

import { presentAlbum } from "../lib/album"
import { isAlbumOpen, PUBLIC_CONFIG_KEYS, readPublicConfig } from "../lib/config"
import { createMemoryDriveApi } from "../lib/drive-client"
import { isSafeId } from "../lib/ids"
import { buildSampleRoll } from "../lib/sample"
import { saveGuestPhoto } from "../lib/save"
import { createDriveStore } from "../lib/store-drive"
import type { PhotoMeta } from "../lib/types"

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9])

function meta(overrides: Partial<PhotoMeta> = {}): PhotoMeta {
  return {
    id: "photo0001",
    createdAt: 10,
    guestId: "guest0001",
    guestName: "Sam",
    device: "iPhone",
    shot: 1,
    hidden: false,
    bytes: 4,
    contentType: "image/jpeg",
    preview: "data:image/jpeg;base64,aaaa",
    sample: false,
    ...overrides,
  }
}

test("public config is an allowlist and never echoes secrets", () => {
  const env = {
    EVENT_NAME: "Mina & Omar",
    HOST_PASSWORD: "super-secret-password",
    GOOGLE_CLIENT_ID: "123.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "gsecret-value",
    GOOGLE_REFRESH_TOKEN: "1//refresh-token-secret",
    GOOGLE_DRIVE_FOLDER_ID: "1abcSecretFolder",
    GOOGLE_SERVICE_ACCOUNT_JSON: '{"private_key":"-----BEGIN PRIVATE KEY-----\\nsecret\\n"}',
    SCRIPT_URL: "https://script.google.com/macros/s/SECRET/exec",
    REVEAL_AT: "2099-01-01T00:00:00Z",
    FEED_MODE: "delayed",
  }
  const config = readPublicConfig(env, Date.parse("2026-01-01T00:00:00Z"))
  assert.deepEqual(Object.keys(config).sort(), [...PUBLIC_CONFIG_KEYS].sort())
  const serialized = JSON.stringify(config)
  assert.equal(serialized.includes("super-secret-password"), false)
  assert.equal(serialized.includes("gsecret-value"), false)
  assert.equal(serialized.includes("refresh-token-secret"), false)
  assert.equal(serialized.includes("1abcSecretFolder"), false)
  assert.equal(serialized.includes("BEGIN PRIVATE KEY"), false)
  assert.equal(serialized.includes("script.google.com"), false)
  assert.equal(serialized.includes("SECRET"), false)
  assert.equal(config.eventName, "Mina & Omar")
  assert.equal(config.albumOpen, false)
  assert.equal(config.hostPasswordRequired, true)
  assert.equal(config.storage, "drive")
})

test("Drive stays unconfigured until the folder and a token are set", () => {
  assert.equal(readPublicConfig({}).storage, "unconfigured")
  assert.equal(readPublicConfig({ GOOGLE_DRIVE_FOLDER_ID: "1abcSecretFolder" }).storage, "unconfigured")
  assert.equal(
    readPublicConfig({
      GOOGLE_DRIVE_FOLDER_ID: "1abcSecretFolder",
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
      GOOGLE_REFRESH_TOKEN: "token",
    }).storage,
    "drive",
  )
})

test("reveal opens only after the chosen time unless the feed is live", () => {
  const future = "2099-06-01T10:00:00+10:00"
  const now = Date.parse("2026-06-01T10:00:00+10:00")
  assert.equal(isAlbumOpen(future, now, "delayed"), false)
  assert.equal(isAlbumOpen(future, Date.parse("2099-06-01T10:00:00+10:00"), "delayed"), true)
  assert.equal(isAlbumOpen(future, now, "immediate"), true)
  assert.equal(isAlbumOpen(null, now, "delayed"), true)
  assert.equal(readPublicConfig({ REVEAL_AT: "open" }).albumOpen, true)
})

test("a locked album gives guests smudges, and the host still gets the photos", () => {
  const photos = [
    meta({ id: "photo0001", hidden: false, preview: "data:image/jpeg;base64,one" }),
    meta({ id: "photo0002", hidden: true, preview: "data:image/jpeg;base64,two", createdAt: 20 }),
  ]
  const guest = presentAlbum(photos, {
    albumOpen: false,
    host: false,
    revealAt: "2099-01-01T00:00:00Z",
    guestId: "guest0001",
    uploadsOpen: true,
  })
  assert.equal(guest.open, false)
  assert.deepEqual(guest.photos, [])
  assert.deepEqual(guest.previews, ["data:image/jpeg;base64,one"])
  assert.equal(guest.count, 1)
  assert.deepEqual(guest.you, { taken: 2 })

  const host = presentAlbum(photos, {
    albumOpen: false,
    host: true,
    revealAt: "2099-01-01T00:00:00Z",
    uploadsOpen: true,
  })
  assert.equal(host.photos.length, 2)
  assert.equal(host.photos[0]?.hidden, true)
  assert.deepEqual(host.previews, [])
})

test("Drive store keeps photos in guest folders and refuses unsafe ids", async () => {
  const api = createMemoryDriveApi("root-folder")
  const store = createDriveStore(api)
  const record = meta()
  await store.put(record, jpeg)
  const loaded = await store.get(record.id)
  assert.equal(loaded?.bytes.equals(jpeg), true)
  assert.equal(loaded?.meta.driveFileId?.startsWith("file"), true)
  const folder = await api.findByName("root-folder", "Guest 001 - iPhone - Sam")
  assert.equal(Boolean(folder), true)
  const hidden = await store.update(record.id, { hidden: true })
  assert.equal(hidden?.hidden, true)
  assert.equal((await store.list())[0]?.hidden, true)
  await store.remove(record.id)
  assert.equal(await store.get(record.id), null)
  await assert.rejects(() => store.put(meta({ id: "../secrets" }), jpeg))
  assert.equal(isSafeId("../secrets"), false)
  assert.equal(isSafeId("short"), false)
})

test("the roll stops at the limit and a retry does not duplicate", async () => {
  const store = createDriveStore(createMemoryDriveApi())
  const config = { shotsPerGuest: 1 }
  const first = await saveGuestPhoto(store, config, {
    id: "photo0001",
    guestId: "guest0001",
    guestName: "Sam",
    device: "iPhone",
    shot: 1,
    preview: "not-an-image",
    bytes: jpeg,
  })
  assert.equal(first.ok, true)
  if (first.ok) assert.equal(first.meta.preview, "")
  const duplicate = await saveGuestPhoto(store, config, {
    id: "photo0001",
    guestId: "guest0001",
    guestName: "Sam",
    device: "iPhone",
    shot: 1,
    preview: "",
    bytes: jpeg,
  })
  assert.equal(duplicate.ok && duplicate.duplicate, true)
  const second = await saveGuestPhoto(store, config, {
    id: "photo0002",
    guestId: "guest0001",
    guestName: "Sam",
    device: "iPhone",
    shot: 2,
    preview: "",
    bytes: jpeg,
  })
  assert.equal(second.ok, false)
  if (!second.ok) assert.equal(second.code, "limit")
  const junk = await saveGuestPhoto(store, config, {
    id: "photo0003",
    guestId: "guest0002",
    guestName: "Alex",
    device: "Phone",
    shot: 1,
    preview: "",
    bytes: Buffer.from("hello"),
  })
  assert.equal(junk.ok, false)
  if (!junk.ok) assert.equal(junk.code, "type")
  assert.equal((await store.list()).length, 1)
})

test("sample photos are real pngs with a short preview", () => {
  const roll = buildSampleRoll(1_700_000_000_000)
  assert.equal(roll.length, 6)
  for (const photo of roll) {
    assert.equal(photo.bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a")
    assert.equal(photo.meta.sample, true)
    assert.equal(photo.meta.preview.startsWith("data:image/png;base64,"), true)
    assert.equal(photo.meta.preview.length < 12_000, true)
    assert.equal(isSafeId(photo.meta.id), true)
  }
})

import { isHost } from "@/lib/auth"
import { json, storageFailure } from "@/lib/http"
import { buildSampleRoll } from "@/lib/sample"
import { saveGuestPhoto } from "@/lib/save"
import { getStore } from "@/lib/store"

export async function POST() {
  if (!(await isHost())) return json({ error: "The host password is required for that." }, 401)
  try {
    const store = getStore()
    const roll = buildSampleRoll(Date.now())
    for (const photo of roll) {
      const saved = await saveGuestPhoto(store, { shotsPerGuest: 0 }, { ...photo.meta, bytes: photo.bytes })
      if (!saved.ok) return json({ error: saved.error }, saved.status)
    }
    return json({ ok: true, added: roll.length })
  } catch (error) {
    return storageFailure(error)
  }
}

export async function DELETE() {
  if (!(await isHost())) return json({ error: "The host password is required for that." }, 401)
  try {
    const store = getStore()
    const samples = (await store.list()).filter((meta) => meta.sample)
    for (const meta of samples) await store.remove(meta.id)
    return json({ ok: true, removed: samples.length })
  } catch (error) {
    return storageFailure(error)
  }
}

import { StorageError } from "@/lib/store-error"

export function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  })
}

export function storageFailure(error: unknown) {
  if (error instanceof StorageError) return json({ error: error.message }, 503)
  console.error(error instanceof Error ? error.name : "storage-error")
  return json(
    { error: "The photo could not be saved. Open the host desk and read the storage note." },
    500,
  )
}

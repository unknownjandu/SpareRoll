import type { AlbumView, PhotoMeta, PublicPhoto } from "@/lib/types"

function toPublic(meta: PhotoMeta): PublicPhoto {
  return {
    id: meta.id,
    createdAt: meta.createdAt,
    guestName: meta.guestName,
    device: meta.device,
    hidden: meta.hidden,
    sample: meta.sample,
  }
}

export function presentAlbum(
  metas: PhotoMeta[],
  options: {
    albumOpen: boolean
    host: boolean
    revealAt: string | null
    guestId?: string | null
    uploadsOpen: boolean
  },
): AlbumView {
  const ordered = [...metas].sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
  const visible = ordered.filter((meta) => !meta.hidden)
  const showPhotos = options.albumOpen || options.host
  const source = options.host ? ordered : visible
  const guestId = options.guestId && options.guestId.length > 0 ? options.guestId : null
  return {
    open: options.albumOpen,
    revealAt: options.revealAt,
    count: visible.length,
    cameras: new Set(ordered.map((meta) => meta.guestId)).size,
    photos: showPhotos ? source.map(toPublic) : [],
    previews: showPhotos ? [] : visible.map((meta) => meta.preview).filter(Boolean).slice(0, 40),
    you: guestId ? { taken: ordered.filter((meta) => meta.guestId === guestId).length } : null,
    host: options.host,
    uploadsOpen: options.uploadsOpen,
  }
}

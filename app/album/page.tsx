import { AlbumScreen } from "@/components/album-screen"
import { loadRuntime } from "@/lib/runtime"

export default async function AlbumPage() {
  const config = await loadRuntime()
  return <AlbumScreen config={config} />
}

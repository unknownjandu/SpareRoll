import { WallScreen } from "@/components/wall-screen"
import { loadRuntime } from "@/lib/runtime"

export default async function WallPage() {
  const config = await loadRuntime()
  return <WallScreen config={config} />
}

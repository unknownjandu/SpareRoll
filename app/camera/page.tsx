import { CameraScreen } from "@/components/camera-screen"
import { loadRuntime } from "@/lib/runtime"

export default async function CameraPage() {
  const config = await loadRuntime()
  return <CameraScreen config={config} />
}

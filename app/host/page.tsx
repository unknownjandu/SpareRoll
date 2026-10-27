import { HostGate } from "@/components/host-gate"
import { HostScreen } from "@/components/host-screen"
import { isHost } from "@/lib/auth"
import { loadRuntime } from "@/lib/runtime"

export default async function HostPage() {
  const [config, unlocked] = await Promise.all([loadRuntime(), isHost()])
  return (
    <HostGate unlocked={unlocked}>
      <HostScreen config={config} />
    </HostGate>
  )
}

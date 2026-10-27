import { HostGate } from "@/components/host-gate"
import { PrintSheet } from "@/components/print-sheet"
import { isHost } from "@/lib/auth"
import { loadRuntime } from "@/lib/runtime"

export default async function PrintPage() {
  const [config, unlocked] = await Promise.all([loadRuntime(), isHost()])
  return (
    <HostGate unlocked={unlocked}>
      <PrintSheet config={config} />
    </HostGate>
  )
}

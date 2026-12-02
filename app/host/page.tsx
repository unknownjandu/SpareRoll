import { HostGate } from "@/components/host-gate"
import { HostScreen } from "@/components/host-screen"
import { isHost } from "@/lib/auth"
import { hostPassword } from "@/lib/settings"
import { loadRuntime } from "@/lib/runtime"

export default async function HostPage() {
  const [config, unlocked] = await Promise.all([loadRuntime(), isHost()])
  if (!hostPassword()) {
    return (
      <main className="mx-auto max-w-md px-5 py-16">
        <h1 className="font-serif text-4xl">Host desk setup</h1>
        <p className="mt-4">Set HOST_PASSWORD in .env.local or your hosting environment, then restart the app.</p>
      </main>
    )
  }
  return (
    <HostGate unlocked={unlocked}>
      <HostScreen config={config} />
    </HostGate>
  )
}


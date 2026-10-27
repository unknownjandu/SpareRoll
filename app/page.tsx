import { WelcomeScreen } from "@/components/welcome-screen"
import { loadRuntime } from "@/lib/runtime"

export default async function HomePage() {
  const config = await loadRuntime()
  return <WelcomeScreen config={config} />
}

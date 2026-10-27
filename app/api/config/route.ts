import { json } from "@/lib/http"
import { loadRuntime } from "@/lib/runtime"

export async function GET() {
  return json(await loadRuntime())
}

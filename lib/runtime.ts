import { connection } from "next/server"

import { readPublicConfig } from "@/lib/config"
import { getStore } from "@/lib/store"
import type { RuntimeConfig } from "@/lib/types"

export async function loadPublicConfig() {
  await connection()
  return readPublicConfig(process.env, Date.now())
}

export async function loadRuntime(): Promise<RuntimeConfig> {
  const config = await loadPublicConfig()
  try {
    const state = await getStore().getState()
    return { ...config, uploadsOpen: state.uploadsOpen }
  } catch {
    return { ...config, uploadsOpen: false }
  }
}


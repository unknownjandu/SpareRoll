import { createPrivateKey } from "node:crypto"
import { loadEnvConfig } from "@next/env"

import { readPublicConfig } from "../lib/config"
import { driveSettings, hostPassword } from "../lib/settings"

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production")
const { credentials, issues } = driveSettings(process.env)
if (credentials?.kind === "service") {
  try {
    if (createPrivateKey(credentials.key).asymmetricKeyType !== "rsa") throw new Error()
  } catch {
    issues.push("Use the RSA private key from the Google service account credentials.")
  }
}
if (!hostPassword()) issues.push("Set HOST_PASSWORD to enable the host desk.")
try {
  readPublicConfig(process.env)
} catch (error) {
  issues.push(error instanceof Error ? error.message : "Check the event settings.")
}
if (issues.length) {
  console.error(issues.join("\n"))
  process.exitCode = 1
} else {
  console.log("Event settings are valid. Take a test photo to verify Drive access.")
}


export const welcomeLayouts = ["split", "invitation", "compact"] as const
export const albumLayouts = ["masonry", "grid", "feed"] as const
export const printLayouts = ["both", "poster", "card"] as const

export type WelcomeLayout = (typeof welcomeLayouts)[number]
export type AlbumLayout = (typeof albumLayouts)[number]
export type PrintLayout = (typeof printLayouts)[number]

export function layoutSetting<T extends string>(
  env: Record<string, string | undefined>,
  key: string,
  choices: readonly [T, ...T[]],
): T {
  const value = env[key]?.trim().toLowerCase()
  if (!value) return choices[0]
  const selected = choices.find((choice) => choice === value)
  if (!selected) throw new Error(`Set ${key} to one of ${choices.join(", ")}.`)
  return selected
}


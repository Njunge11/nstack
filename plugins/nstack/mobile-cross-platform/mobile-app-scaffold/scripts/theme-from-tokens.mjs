#!/usr/bin/env node
// Writes src/theme.ts from a design system's tokens.json, and puts the font files in app.json.
// Usage: node theme-from-tokens.mjs <path to tokens.json> <app folder>
// Exits 1 with the command to run when a font package is missing.
import fs from "node:fs"
import path from "node:path"

const [tokensPath, appDir = "."] = process.argv.slice(2)
if (!tokensPath) {
  console.error("Usage: node theme-from-tokens.mjs <path to tokens.json> <app folder>")
  process.exit(1)
}
const tokens = JSON.parse(fs.readFileSync(tokensPath, "utf8"))

// A token is a string or { <theme id>: value }. The app has the first theme, or both themes when
// the design system has a "light" and a "dark" one.
const themes = tokens.color?.themes ?? [{ id: "light" }]
const firstTheme = themes[0].id
const twoThemes = ["light", "dark"].every((id) => themes.some((theme) => theme.id === id))
const colorList = tokens.color?.tokens ?? []
const colorsOf = (theme) => {
  const rawColor = Object.fromEntries(
    colorList.map((t) => [t.name, typeof t.value === "string" ? t.value : (t.value[theme] ?? t.value[firstTheme])]),
  )
  const resolve = (value, seen = new Set()) => {
    const alias = /^\{(.+)\}$/.exec(value)
    if (!alias) return value
    if (seen.has(alias[1]) || !(alias[1] in rawColor)) throw new Error(`Bad colour alias ${value}`)
    seen.add(alias[1])
    return resolve(rawColor[alias[1]], seen)
  }
  return Object.fromEntries(Object.keys(rawColor).map((name) => [name, resolve(rawColor[name])]))
}
const colors = colorsOf(firstTheme)

const px = (v) => (typeof v === "number" ? v : Number.parseFloat(v))
const lengths = (family) =>
  Object.fromEntries((tokens[family]?.tokens ?? []).map((t) => [t.name, px(t.value)]))
const space = lengths("spacing")
const radius = lengths("radius")
const shadow = Object.fromEntries(
  (tokens.shadow?.tokens ?? []).map((t) => [t.name, typeof t.value === "string" ? t.value : t.value[firstTheme]]),
)

// A Google font in an @expo-google-fonts package, used by its family name and weight. A file
// name as fontFamily works only on Android: iOS names a font by the family inside the file.
const WEIGHT = { 100: "Thin", 200: "ExtraLight", 300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black" }
const firstFamily = (stack) => stack.split(",")[0].trim().replaceAll(/^["']|["']$/g, "")
const fontFiles = new Map() // family -> [{ path, weight, style }]
const missing = new Set()
const fontFor = (stack, weight, italic) => {
  const family = firstFamily(stack)
  const pascal = family.replaceAll(/[^A-Za-z0-9]/g, "")
  const pkg = `@expo-google-fonts/${family.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`
  const style = `${weight}${WEIGHT[weight]}${italic ? "_Italic" : ""}`
  const file = path.join("node_modules", pkg, style, `${pascal}_${style}.ttf`)
  if (!fs.existsSync(path.join(appDir, file))) missing.add(pkg)
  const defs = fontFiles.get(family) ?? []
  if (!defs.some((d) => d.path === file)) defs.push({ path: file, weight, ...(italic && { style: "italic" }) })
  fontFiles.set(family, defs)
  return { fontFamily: family, fontWeight: String(weight), ...(italic && { fontStyle: "italic" }) }
}

const families = tokens.type?.families ?? {}
const type = {}
for (const group of tokens.type?.groups ?? []) {
  for (const s of group.styles) {
    const stack = families[s.family ?? group.family]
    const weight = Number(s.fontWeight ?? 400)
    const fontSize = px(s.fontSize)
    const lh = s.lineHeight
    /** @type {{ fontFamily: string, fontWeight: string, fontStyle?: string, fontSize: number, lineHeight: number, letterSpacing?: number }} */
    const style = {
      ...fontFor(stack, weight, s.fontStyle === "italic"),
      fontSize,
      lineHeight: typeof lh === "number" && lh < 10 ? Math.round(lh * fontSize) : px(lh ?? fontSize * 1.3),
    }
    if (s.letterSpacing !== undefined) style.letterSpacing = px(s.letterSpacing)
    type[s.name] = style
  }
}

if (missing.size) {
  console.error(`Missing font packages. Run in ${appDir}:\n  bunx expo install ${[...missing].join(" ")}`)
  process.exit(1)
}

// With two themes, each color is a DynamicColorIOS: iOS itself changes it with the theme of the
// phone, so a static StyleSheet needs no second style. It exists only on iOS: Android has the
// light theme.
const colorCode = twoThemes
  ? `import { DynamicColorIOS, Platform } from "react-native"

// The plain values, for an API that takes only a string.
export const palettes = ${JSON.stringify({ light: colorsOf("light"), dark: colorsOf("dark") }, null, 2)} as const

const themed = (name: keyof typeof palettes.light) =>
  Platform.OS === "ios"
    ? DynamicColorIOS({ light: palettes.light[name], dark: palettes.dark[name] })
    : palettes.light[name]

export const colors = {
${Object.keys(colors).map((name) => `  ${JSON.stringify(name)}: themed(${JSON.stringify(name)}),`).join("\n")}
}
`
  : `export const colors = ${JSON.stringify(colors, null, 2)} as const
`

const out = `// Made from ${path.basename(tokensPath)} by theme-from-tokens.mjs. Change the tokens, then run the script again.
${colorCode}
export const space = ${JSON.stringify(space, null, 2)} as const

export const radius = ${JSON.stringify(radius, null, 2)} as const

export const shadow = ${JSON.stringify(shadow, null, 2)} as const

export const type = ${JSON.stringify(type, null, 2)} as const
`
fs.mkdirSync(path.join(appDir, "src"), { recursive: true })
fs.writeFileSync(path.join(appDir, "src/theme.ts"), out)

// app.json: the expo-font plugin embeds each font file at build time; the themes set the scheme.
const appJsonPath = path.join(appDir, "app.json")
const app = JSON.parse(fs.readFileSync(appJsonPath, "utf8"))
const plugins = (app.expo.plugins ?? []).filter((p) => (Array.isArray(p) ? p[0] : p) !== "expo-font")
const defs = [...fontFiles.values()].flat()
plugins.push([
  "expo-font",
  {
    android: { fonts: [...fontFiles].map(([fontFamily, d]) => ({ fontFamily, fontDefinitions: d })) },
    ios: { fonts: defs.map((d) => d.path) },
  },
])
app.expo.plugins = plugins
if (twoThemes) {
  app.expo.userInterfaceStyle = "light"
  app.expo.ios = { ...app.expo.ios, userInterfaceStyle: "automatic" }
} else if (["light", "dark"].includes(firstTheme)) {
  app.expo.userInterfaceStyle = firstTheme
}
fs.writeFileSync(appJsonPath, `${JSON.stringify(app, null, 2)}\n`)

console.log(`Wrote src/theme.ts: ${Object.keys(colors).length} colours, ${Object.keys(type).length} text styles, ${defs.length} font files in app.json.`)

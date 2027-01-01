#!/usr/bin/env node
// Measures each board of a designs folder in headless Chrome. Reports each value that is not of the
// design system, that breaks a standard, or that differs from the same thing on the other boards.
// Usage: node audit-boards.mjs <designs folder> <tokens.json> [--fix] [--board <Name>]... [--json <file>]
// --fix writes each correction that has one value into the boards, and lists each kind of
// correction. Exits 1 when it reports a fault.
import { spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { correct } from "./fix-source.mjs"

const argv = process.argv.slice(2)
const flags = { board: [] }
const places = []
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === "--board") flags.board.push(argv[(i += 1)])
  else if (argv[i] === "--fix") flags.fix = true
  else if (argv[i].startsWith("--")) flags[argv[i].slice(2)] = argv[(i += 1)]
  else places.push(argv[i])
}
const [designs, tokensPath] = places
if (!designs || !tokensPath) {
  console.error("Usage: node audit-boards.mjs <designs folder> <tokens.json> [--fix] [--board <Name>]... [--json <file>]")
  process.exit(2)
}

// ---- The design system ----

const tokens = JSON.parse(fs.readFileSync(tokensPath, "utf8"))
const num = (value) => Math.round(parseFloat(value) * 100) / 100
const scaleOf = (group) => [...new Set((tokens[group]?.tokens ?? []).map((t) => num(t.value)))].sort((a, b) => a - b)
const SPACE = scaleOf("spacing")
const RADIUS = scaleOf("radius")
const firstFamily = (list) => list.split(",")[0].replaceAll(/["']/g, "").trim()
const FAMILIES = Object.fromEntries(Object.entries(tokens.type?.families ?? {}).map(([key, list]) => [key, firstFamily(list)]))
const STYLES = (tokens.type?.groups ?? []).flatMap((group) =>
  group.styles.map((style) => ({
    name: style.name,
    family: FAMILIES[group.family],
    size: num(style.fontSize),
    lineHeight: num(style.lineHeight),
    weight: Number(style.fontWeight),
    spacing: num(style.letterSpacing ?? 0),
  })),
)

// A color as [r, g, b, a]. Chrome gives rgb() and rgba(); a token is a hex or an rgba().
function rgba(text) {
  const value = text.trim().toLowerCase()
  if (value === "transparent") return [0, 0, 0, 0]
  const hex = /^#([0-9a-f]{3,8})$/.exec(value)
  if (hex) {
    const h = hex[1].length <= 4 ? [...hex[1]].map((c) => c + c).join("") : hex[1]
    const part = (at) => parseInt(h.slice(at, at + 2), 16)
    return [part(0), part(2), part(4), h.length === 8 ? Math.round((part(6) / 255) * 100) / 100 : 1]
  }
  const parts = /^rgba?\(([^)]+)\)$/.exec(value)?.[1].split(/[\s,/]+/).filter(Boolean).map(Number)
  if (!parts || parts.length < 3) return undefined
  return [parts[0], parts[1], parts[2], parts[3] ?? 1]
}
const key = (color) => color.join(",")
const opaque = (color) => color && color[3] > 0
const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) + 255 * Math.abs(a[3] - b[3])
/** @param {number[]} color */
const hex = ([r, g, b, a]) => "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("").toUpperCase() + (a < 1 ? ` at ${Math.round(a * 100)}%` : "")

// The colors of each theme: color to { name, value }.
const themeIds = (tokens.color?.themes ?? [{ id: "light" }]).map(({ id }) => id)
const colorTokens = tokens.color?.tokens ?? []
function paletteOf(theme) {
  const raw = Object.fromEntries(
    colorTokens.map((t) => [t.name, typeof t.value === "string" ? t.value : (t.value[theme] ?? t.value[themeIds[0]])]),
  )
  const resolve = (value) => {
    const alias = /^\{(.+)\}$/.exec(value)
    return alias ? resolve(raw[alias[1]]) : value
  }
  const palette = new Map()
  for (const [name, value] of Object.entries(raw)) {
    const color = rgba(resolve(value))
    if (color && !palette.has(key(color))) palette.set(key(color), { name, value: resolve(value), color })
  }
  return palette
}
const PALETTES = Object.fromEntries(themeIds.map((id) => [id, paletteOf(id)]))
const isToken = (color) => Object.values(PALETTES).some((palette) => palette.has(key(color)))

// The layers of a shadow, each as { ring, color, text }. A layer with no offset and no blur is a
// ring: a border. Chrome puts the color first, a token puts it last.
function layersOf(text) {
  if (!text || text === "none") return []
  return text.split(/,(?![^(]*\))/).map((layer) => {
    const found = /(rgba?\([^)]+\)|#[0-9a-f]{3,8})/i.exec(layer)?.[0] ?? "transparent"
    const [x = 0, y = 0, blur = 0, spread = 0] = layer.replace(found, "").replace("inset", "").trim().split(/\s+/).map(num)
    const color = rgba(found)
    return { ring: x === 0 && y === 0 && blur === 0, color, text: `${x} ${y} ${blur} ${spread} ${hex(color)}` }
  })
}
const SHADOWS = new Set((tokens.shadow?.tokens ?? []).flatMap((t) => layersOf(t.value).map((layer) => layer.text)))

// ---- The measurements ----

function chrome() {
  const found = [
    process.env.CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].find((each) => each && fs.existsSync(each))
  if (!found) throw new Error("No Chrome. Set CHROME to the path of a Chrome, Chromium or Edge.")
  return found
}

const canvas = JSON.parse(fs.readFileSync(path.join(designs, "canvas.json"), "utf8"))
const nameOfFile = (file) => file.replace(/\.dc\.html$/, "")
const boards = Object.keys(canvas.boards).filter(
  (file) => (flags.board.length === 0 || flags.board.includes(nameOfFile(file))) && fs.existsSync(path.join(designs, file)),
)
const probe = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "measure.js"), "utf8")

// One Chrome for the run, with a tab for each board: a start of Chrome for each board takes most
// of the time. The DevTools protocol goes over a pipe, so Chrome opens no port.
function openBrowser() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "design-audit-"))
  const args = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-pipe", `--user-data-dir=${profile}`]
  const child = spawn(chrome(), args, { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] })
  // Node gives each pipe after the first three as a stream that reads and writes.
  const toChrome = /** @type {import("node:stream").Writable} */ (child.stdio[3])
  const fromChrome = /** @type {import("node:stream").Readable} */ (child.stdio[4])
  const waiting = new Map()
  const events = new Map()
  let [last, text] = [0, ""]
  fromChrome.setEncoding("utf8")
  fromChrome.on("data", (chunk) => {
    const messages = (text + chunk).split("\0")
    text = messages.pop()
    for (const message of messages.map((each) => JSON.parse(each))) {
      if (message.id === undefined) events.get(`${message.sessionId} ${message.method}`)?.()
      else if (message.error) waiting.get(message.id).reject(new Error(message.error.message))
      else waiting.get(message.id).resolve(message.result)
      waiting.delete(message.id)
    }
  })
  const stopped = new Promise((resolve) => child.on("exit", resolve))
  stopped.then(() => waiting.forEach(({ reject }) => reject(new Error("Chrome stopped"))))
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      last += 1
      waiting.set(last, { resolve, reject })
      toChrome.write(`${JSON.stringify({ id: last, method, params, sessionId })}\0`)
    })
  return {
    send,
    once: (sessionId, method) => new Promise((resolve) => events.set(`${sessionId} ${method}`, resolve)),
    // Chrome writes to its profile until it stops: the folder goes after that.
    close: async () => {
      send("Browser.close").catch(() => child.kill())
      await stopped
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    },
  }
}

// Opens the board in a tab of its size, and runs measure.js in it.
async function measure(browser, file) {
  const { w = 390, h = 844 } = canvas.boards[file]
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" })
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true })
  await browser.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false }, sessionId)
  await browser.send("Page.enable", {}, sessionId)
  const loaded = browser.once(sessionId, "Page.loadEventFired")
  await browser.send("Page.navigate", { url: pathToFileURL(path.resolve(designs, file)).href }, sessionId)
  const late = new Promise((_, reject) => setTimeout(reject, 30000, new Error(`${file}: the page did not load in 30 seconds`)).unref())
  await Promise.race([loaded, late])
  const { result } = await browser.send("Runtime.evaluate", { expression: probe, awaitPromise: true, returnByValue: true }, sessionId)
  await browser.send("Target.closeTarget", { targetId })
  if (typeof result.value !== "string") throw new Error(`${file}: Chrome gave no measurements`)
  return JSON.parse(result.value)
}

// Four tabs at a time.
async function measureAll(browser, files) {
  const measured = {}
  const queue = [...files]
  const worker = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) measured[nameOfFile(file)] = await measure(browser, file)
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  return Object.fromEntries(files.map((file) => [nameOfFile(file), measured[nameOfFile(file)]]))
}

// ---- The checks of one element ----

const findings = []
const skipped = []
const OTHER_FONT = "its font is not of the design system: a picture of the phone's system or of another app"
const report = (board, check, node, found, want, fixes = []) => findings.push({ board, check, element: nameOf(node), found, want, fixes })
const nameOf = (node) => ((node.text ?? node.label) ? `"${(node.text ?? node.label).slice(0, 32)}"` : `${node.tag} ${node.rect[2]}x${node.rect[3]}`)
// The correction of a value is the nearest step, and 0 is a step. Of two steps at one distance, the
// smaller: more room can push a text out of its box.
const nearest = (scale, value) => [0, ...scale].reduce((best, step) => (Math.abs(step - value) < Math.abs(best - value) ? step : best))
const nearToken = (palette, color) => [...palette.values()].toSorted((a, b) => far(a.color, color) - far(b.color, color))[0]
const painted = (node) => opaque(rgba(node.bg)) || node.image || node.border.some((w) => w > 0) || node.shadow !== "none" || node.picture
const visible = (node) => painted(node) || node.text !== undefined
// A measured length that the design set is a whole number. One that follows from a text is not.
const whole = (value) => Math.abs(value - Math.round(value)) < 0.05
// A room of more than the largest step is free room, not a step.
const offScale = (value) => whole(value) && Math.round(value) > 0 && Math.round(value) <= SPACE.at(-1) && !SPACE.includes(Math.round(value))
const SIDES = ["top", "right", "bottom", "left"]

// Spacing: each padding, margin and gap is a step of the spacing scale. A thicker border takes its
// width from the padding, so the content does not move: such a padding is correct when a part of
// the board with the same height and corners has a step there, and the same sum of border and
// padding. An icon or a loading bar in a line of text has the margins that center it: its height
// and twice the margin make a line height of the type scale.
function checkSpace(board, node, nodes) {
  const step = (v) => (v !== null && offScale(Math.abs(v)) ? Math.sign(v) * nearest(SPACE, Math.abs(v)) : v)
  const room = (each, side) => each.padding[side] + each.border[side]
  const held = (side) =>
    nodes.some((other) => other.rect[3] === node.rect[3] && `${other.radius}` === `${node.radius}` && other.border[side] !== node.border[side] && !offScale(other.padding[side]) && room(other, side) === room(node, side))
  const flex = node.display.includes("flex") || node.display.includes("grid")
  const groups = [
    { prop: "padding", names: SIDES.map((side) => `padding-${side}`), values: node.padding },
    { prop: "margin", names: SIDES.map((side) => `margin-${side}`), values: node.margin },
    ...(flex ? [{ prop: "gap", names: ["row gap", "column gap"], values: node.gap }] : []),
  ]
  for (const { prop, names, values } of groups) {
    const centered = (value, side) => side % 2 === 0 && value > 0 && STYLES.some((style) => style.lineHeight === node.rect[3] + 2 * value)
    const kept = (value, side) => (prop === "padding" && held(side)) || (prop === "margin" && centered(value, side))
    const next = values.map((value, side) => (kept(value, side) ? value : step(value)))
    const fix = prop === "gap" ? { src: node.src, kind: "gap", values: next } : { src: node.src, kind: "box", prop, sides: next }
    for (const value of new Set(values.filter((v, i) => v !== next[i]))) {
      report(board, "spacing", node, `${names.filter((_, i) => values[i] === value && next[i] !== value).join(", ")} ${value}`, `${step(value)}`, [fix])
    }
  }
}

// Spacing: blocks that a board places by position have no margin. The room under the nearest block
// above is measured. A block that lies over an earlier block is a layer (a sheet, a button that
// floats), not a part of the stack. The correction moves the block, and each block under it.
function checkStack(board, children) {
  const shown = children.filter((c) => c.display !== "inline" && c.rect[2] > 0 && c.rect[3] > 0 && !c.hidden)
  const covers = ({ rect: a }, { rect: b }) => a[0] < b[0] + b[2] - 1 && b[0] < a[0] + a[2] - 1 && a[1] < b[1] + b[3] - 1 && b[1] < a[1] + a[3] - 1
  const blocks = shown.filter((block) => !shown.some((other) => other.id < block.id && covers(block, other)))
  for (const block of blocks) {
    const [x, y, w] = block.rect
    const bottom = (other) => other.rect[1] + other.rect[3]
    const above = blocks
      .filter((other) => other !== block && other.rect[0] < x + w - 1 && other.rect[0] + other.rect[2] > x + 1 && bottom(other) <= y + 0.5)
      .toSorted((a, b) => bottom(b) - bottom(a))[0]
    if (!above || (block.position !== "absolute" && above.position !== "absolute")) continue
    const gap = Math.round(y - bottom(above))
    if (!offScale(y - bottom(above))) continue
    const by = nearest(SPACE, gap) - gap
    const moved = block.position === "absolute" ? blocks.filter((other) => other.position === "absolute" && other.rect[1] >= y - 0.5) : []
    report(board, "spacing", block, `${gap} px under ${nameOf(above)}`, `${gap + by} px`, moved.map((other) => ({ src: other.src, kind: "top", by })))
  }
}

// Radius: a corner is a step of the radius scale, or a full round.
function checkRadius(board, node) {
  if (!painted(node) && !node.clip) return
  const [, , w, h] = node.rect
  const off = (value) => !value.includes("%") && !value.includes(" ") && num(value) !== 0 && !RADIUS.includes(num(value)) && num(value) < Math.min(w, h) / 2 - 0.5
  const next = node.radius.map((value) => (off(value) ? `${nearest(RADIUS, num(value))}px` : value))
  for (const value of new Set(node.radius.filter(off))) {
    report(board, "radius", node, `radius ${num(value)}`, `${nearest(RADIUS, num(value))}`, [{ src: node.src, kind: "radius", values: next }])
  }
}

// Type: each text is one style of the type scale. The correction is a style of the same size. With
// no such style, it is the style with the least change of size and line height, each as a part of
// its value. The line height of an inline part has no effect. A text with the size and the line
// height of a style of another font is that style in its font: a figure in a sentence.
const FIELD = { size: "size", lineHeight: "line height", weight: "weight", spacing: "letter spacing" }
const CSS = { size: ["font-size", "px"], lineHeight: ["line-height", "px"], weight: ["font-weight", ""], spacing: ["letter-spacing", "px"] }
function checkType(board, node) {
  if (node.text === undefined) return
  const fields = Object.keys(FIELD).filter((field) => field !== "lineHeight" || node.display !== "inline")
  const family = STYLES.filter((style) => style.family === node.family)
  if (family.length === 0) return report(board, "type", node, `font ${node.family}`, Object.values(FAMILIES).join(" or "))
  const sameBox = (style) => style.size === node.size && (!fields.includes("lineHeight") || style.lineHeight === node.lineHeight)
  if (!family.some(sameBox) && STYLES.some(sameBox)) return
  const misses = (style) => fields.filter((field) => style[field] !== node[field])
  const change = (style, field) => (fields.includes(field) && node[field] ? Math.abs(style[field] - node[field]) / node[field] : 0)
  const apart = (style) => change(style, "size") + change(style, "lineHeight")
  const sized = family.filter((style) => style.size === node.size)
  const style = (sized.length > 0 ? sized : family).toSorted((a, b) => apart(a) - apart(b) || misses(a).length - misses(b).length || a.size - b.size)[0]
  if (misses(style).length === 0) return
  const say = (from) => misses(style).map((field) => `${FIELD[field]} ${from[field] ?? "not set"}`).join(", ")
  const set = Object.fromEntries(misses(style).map((field) => [CSS[field][0], `${style[field]}${style[field] === 0 ? "" : CSS[field][1]}`]))
  report(board, "type", node, `${node.family} ${node.size}: ${say(node)}`, `${say(style)} (${style.name})`, [{ src: node.src, kind: "set", set }])
}

// Color: each text, fill, border and ring is a color token of the theme of the board. Each other
// shadow is a layer of a shadow token. The correction is the nearest token.
function checkColor(board, node, palette) {
  const layers = layersOf(node.shadow)
  const uses = [
    ...(node.text === undefined ? [] : [["text", rgba(node.color)]]),
    ["fill", rgba(node.bg)],
    ...(node.border.some((w) => w > 0) ? [["border", rgba(node.borderColor)]] : []),
    ...layers.filter((layer) => layer.ring).map((layer) => ["ring", layer.color]),
  ]
  for (const [use, color] of uses) {
    if (!opaque(color) || palette.has(key(color))) continue
    const token = nearToken(palette, color)
    report(board, "color", node, `${use} ${hex(color)}`, `${token.name} ${hex(token.color)}`, [{ src: node.src, kind: "color", use, from: color, to: token.value }])
  }
  for (const layer of layers) {
    if (!layer.ring && opaque(layer.color) && !SHADOWS.has(layer.text)) report(board, "color", node, `shadow ${layer.text}`, "a shadow token")
  }
}

// Contrast (WCAG 2.2, 1.4.3): 4.5 to 1; 3 to 1 for text of 24 px, or of 18.66 px in bold. A text on
// a picture, under a cover, or in an inactive control is not measured. The report names the nearest
// token that passes.
const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1)
/** @param {number[]} color */
const luminance = ([r, g, b]) => {
  const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}
// The ground of a text: the layers under it as one color, from the top one to the first with no
// alpha. Undefined when a picture is under the text, or when each layer has an alpha.
function groundOf(under) {
  const layers = []
  for (const layer of under.layers) {
    if (layer.image) return undefined
    const color = rgba(layer.bg)
    if (!opaque(color)) continue
    layers.push(color)
    if (color[3] === 1) break
  }
  if (layers.at(-1)?.[3] !== 1) return undefined
  return layers.reduceRight((below, layer) => over(layer, below))
}
// The least contrast of a text: 3 to 1 for a large text, 4.5 to 1 for each other.
const leastOf = (node) => (node.size >= 24 || (node.size >= 18.66 && node.weight >= 700) ? 3 : 4.5)
function checkContrast(board, node, inactive, palette) {
  if (node.text === undefined || node.hidden || inactive || !node.under || node.under.covered) return
  const ground = groundOf(node.under)
  if (!ground) return
  const ink = rgba(node.color)
  const text = over([ink[0], ink[1], ink[2], ink[3] * node.alpha], ground).map(Math.round)
  const ratio = (color) => {
    const [light, dark] = [luminance(over(color, ground)), luminance(ground)].sort((a, b) => b - a)
    return (light + 0.05) / (dark + 0.05)
  }
  const least = leastOf(node)
  if (ratio(text) >= least) return
  // The token that passes with the nearest hue; of two such, the nearest lightness.
  const hue = ([r, g, b]) => Math.abs(r - g - (text[0] - text[1])) + Math.abs(g - b - (text[1] - text[2]))
  const token = [...palette.values()]
    .filter(({ color }) => color[3] === 1 && ratio(color) >= least)
    .toSorted((a, b) => hue(a.color) - hue(b.color) || Math.abs(luminance(a.color) - luminance(text)) - Math.abs(luminance(b.color) - luminance(text)))[0]
  report(board, "contrast", node, `${ratio(text).toFixed(2)} to 1, ${hex(text)} on ${hex(ground.map(Math.round))}`, token ? `${token.name} ${hex(token.color)}: ${ratio(token.color).toFixed(2)} to 1. The least is ${least} to 1` : `${least} to 1 or more`)
}

// Text placement: no text is cut, leaves its box or leaves the screen.
function checkOverflow(board, node, width, scrolls) {
  if (node.text === undefined) return
  const [x, , w] = node.textRect
  if (node.clip && node.scrollWidth > node.clientWidth + 1 && !node.ellipsis) report(board, "text placement", node, "the text is cut", "the whole text")
  else if (!scrolls && (x < -0.5 || x + w > width + 0.5)) report(board, "text placement", node, "the text leaves the screen", "the text inside the screen")
  else if (node.display !== "inline" && x + w > node.rect[0] + node.rect[2] + 0.5) report(board, "text placement", node, "the text is wider than its box", "the text inside its box")
}

// The one line of text of a pill or a button: its own text, or that of its only child. Undefined
// when the node is not a pill or a button with one line of text.
function labelOf(node, child) {
  const label = node.kids === 0 ? (node.text === undefined ? undefined : node) : node.text === undefined ? child : undefined
  if (!label || label.lines !== 1 || node.rect[3] > 72 || node.display === "inline" || !(painted(node) || node.control)) return undefined
  return label
}

// Alignment: one line of text in a pill or a button is at its center.
function checkCenter(board, node, child) {
  const label = labelOf(node, child)
  if (!label) return
  const [x, y, w, h] = node.rect
  const [tx, ty, tw, th] = label.textRect
  const dy = Math.round((ty + th / 2 - (y + h / 2)) * 10) / 10
  if (Math.abs(dy) > 1) report(board, "alignment", node, `the text is ${Math.abs(dy)} px ${dy > 0 ? "below" : "above"} the center`, "the center")
  const centered = node.textAlign === "center" || (node.display.includes("flex") && node.justify === "center")
  const dx = Math.round((tx + tw / 2 - (x + w / 2)) * 10) / 10
  if (centered && Math.abs(dx) > 1) report(board, "alignment", node, `the text is ${Math.abs(dx)} px ${dx > 0 ? "right" : "left"} of the center`, "the center")
}

// Alignment: the children of one column have one left edge.
function checkColumn(board, parent, children) {
  const row = parent.display.includes("flex") && parent.direction.startsWith("row")
  if (row || parent.align === "center" || parent.textAlign === "center") return
  const flow = children.filter((c) => c.position !== "absolute" && c.display !== "inline" && c.rect[2] > 0 && visible(c) && whole(c.rect[0]))
  const lefts = flow.map((c) => c.rect[0])
  for (const child of flow) {
    const near = lefts.filter((x) => x !== child.rect[0] && Math.abs(x - child.rect[0]) <= 3)
    const same = lefts.filter((x) => x === child.rect[0]).length
    if (near.length > same) report(board, "alignment", child, `left edge at ${child.rect[0]}`, `${near[0]}, as the elements next to it`)
  }
}

// ---- One pattern for all boards ----

// Like things are never 1 to 3 px apart on purpose. The value of fewer boards is the slip. It is
// reported against a value of 8 times more boards, or as one of two values when `both` is set.
/**
 * @template T
 * @param {{ board: string, node: object, value: T }[]} uses
 * @param {{ within: (usual: T, mine: T) => boolean, check: string, say: (mine: T, usual: T) => string[], both?: boolean }} how
 */
function slips(uses, { within, check, say, both }) {
  const boardsOf = new Map()
  for (const use of uses) boardsOf.set(use.value, (boardsOf.get(use.value) ?? new Set()).add(use.board))
  for (const use of uses) {
    const mine = boardsOf.get(use.value).size
    const more = [...boardsOf].filter(([value, set]) => value !== use.value && within(value, use.value) && set.size > mine).toSorted((a, b) => b[1].size - a[1].size)[0]
    if (!more) continue
    const [found, want] = say(use.value, more[0])
    const usual = more[1].size
    if (usual >= 10 && usual >= 8 * mine) report(use.board, check, use.node, found, `${want}, as on ${usual} boards`)
    else if (both && mine >= 3) report(use.board, check, use.node, found, `one value: ${usual} boards have ${want}, ${mine} boards have this`)
  }
}

// A part with text only in a font that is not of the design system is a picture of the phone's
// system or of another app (a keyboard, a permission dialog). It is listed, not measured.
function markPictures(nodes) {
  const own = Object.values(FAMILIES)
  const texts = nodes.map(() => [0, 0])
  for (const node of nodes.toReversed()) {
    if (node.text !== undefined) texts[node.id] = [texts[node.id][0] + 1, texts[node.id][1] + (own.includes(node.family) ? 0 : 1)]
    if (node.parent !== null) texts[node.parent] = [0, 1].map((i) => texts[node.parent][i] + texts[node.id][i])
  }
  for (const node of nodes) {
    const [all, foreign] = texts[node.id]
    node.system = (node.parent !== null && nodes[node.parent].system) || (all > 0 && all === foreign)
  }
}

// The painted element that a node is on: a card, a sheet, a field, or the screen.
function surfaceOf(nodes, node) {
  for (let at = nodes[node.parent]; at; at = nodes[at.parent]) if (painted(at) && !at.picture) return at
  return nodes[0]
}

// An item that its parent centers, or that an automatic margin moves, has no edge of its own. The
// same holds for each item inside it.
function floats(nodes, node) {
  if (node.parent === null) return false
  const parent = nodes[node.parent]
  const flex = parent.display.includes("flex")
  const centered = flex && (parent.direction.startsWith("row") ? ["center", "space-around", "space-evenly"].includes(parent.justify) : parent.align === "center")
  return centered || node.margin[1] === null || node.margin[3] === null || (!painted(parent) && floats(nodes, parent))
}
const textFloats = (node) => ["center", "right", "end"].includes(node.textAlign) || (node.display.includes("flex") && node.justify === "center")

// The things of a board that can have an edge: each painted element, and each text that its line
// does not move. Each has its box and the surface that it is on.
function edgeItems(nodes) {
  const items = []
  for (const node of nodes.slice(1)) {
    if (node.system || floats(nodes, node)) continue
    if (painted(node)) items.push({ node, box: node.rect, surface: surfaceOf(nodes, node), ends: true })
    if (node.text !== undefined && !textFloats(node)) items.push({ node, box: node.textRect, surface: painted(node) ? node : surfaceOf(nodes, node) })
  }
  return items
}
// Is the box of one item in the box of another.
const inside = (a, b) => a.box[0] >= b.box[0] - 0.5 && a.box[0] + a.box[2] <= b.box[0] + b.box[2] + 0.5 && a.box[1] >= b.box[1] - 0.5 && a.box[1] + a.box[3] <= b.box[1] + b.box[3] + 0.5

// The other items in the row of an item, on its surface. Undefined when the item has no edge to
// measure: it has no size, its surface is narrow, it is not inside the sides of its surface, or
// another item is around it.
function rowOf(items, item, width) {
  const [x, y, w, h] = item.box
  const [sx, , sw] = item.surface.rect
  if (w === 0 || h === 0 || sw < 0.6 * width || x < sx || x + w > sx + sw + 0.5) return undefined
  const rest = items.filter((other) => other !== item && other.surface === item.surface)
  // An icon in its ring: the ring has the edge.
  if (rest.some((other) => inside(item, other) && !inside(other, item))) return undefined
  return rest.filter((other) => !inside(other, item) && other.box[1] < y + h - 1 && other.box[1] + other.box[3] > y + 1)
}

// The room between the inner edge of a surface and the first and the last thing in each of its
// rows. Surfaces of one place and size are compared.
function edgesOf(board, nodes, width, edges) {
  const items = edgeItems(nodes)
  const add = (side, surface, node, room) => {
    if (!whole(room)) return
    const [sx, , sw, sh] = surface.rect
    const name = `${side} edge of ${sw >= width ? "the screen" : sh > 72 ? `its card (${sw} wide)` : `its box (${sw} by ${sh})`}`
    const value = Math.round(room)
    const id = `${name}, at ${Math.round(sx)}`
    edges.set(id, { name, uses: [...(edges.get(id)?.uses ?? []), { board, node, value }] })
  }
  for (const item of items) {
    const [x, , w] = item.box
    const [sx, , sw] = item.surface.rect
    const [, borderRight, , borderLeft] = item.surface.border
    const row = rowOf(items, item, width)
    if (!row) continue
    if (!row.some((other) => other.box[0] + other.box[2] <= x + 0.5)) add("left", item.surface, item.node, x - sx - borderLeft)
    if (item.ends && !row.some((other) => other.box[0] >= x + w - 0.5)) add("right", item.surface, item.node, sx + sw - borderRight - x - w)
  }
}

// The text of a control, a pill or a box: its own text, or that of its only child.
const textOf = (node, children) => (node.text !== undefined ? node : children.length === 1 && children[0].text !== undefined ? children[0] : undefined)
// The corner of a look: a full round, or the radius.
const cornerOf = (node) => (num(node.radius[0]) >= node.rect[3] / 2 - 0.5 ? "full" : num(node.radius[0]))
// How a control, a pill or a box looks, as one value. The width and the text are not part of it.
function lookOf(node, children) {
  const h = node.rect[3]
  const text = textOf(node, children)
  const single = node.control || (text?.lines === 1 && h <= 72)
  if (!single && node.padding.every((side) => side === 0)) return undefined
  return JSON.stringify({
    ...(single && { height: h }),
    radius: cornerOf(node),
    padding: node.padding.join(" "),
    fill: node.bg,
    border: node.border[0] > 0 ? `${node.border[0]} ${node.borderColor}` : "none",
    ...(single && text && { "font size": text.size, "font weight": text.weight, "text color": text.color }),
  })
}

// The one value in which two looks differ, or undefined.
function differs(a, b) {
  const [one, two] = [JSON.parse(a), JSON.parse(b)]
  const names = Object.keys(one)
  if (names.join() !== Object.keys(two).join()) return undefined
  const differ = names.filter((name) => one[name] !== two[name])
  return differ.length === 1 ? [differ[0], one[differ[0]], two[differ[0]]] : undefined
}

// Two values of a look that are not numbers, and differ only a little: two colors that are near,
// or two lists of lengths with no more than 4 px between each pair.
function nearText(x, y) {
  const [c1, c2] = [rgba(x), rgba(y)]
  if (c1 && c2) return far(c1, c2) <= 24 && !isToken(c2)
  const [p1, p2] = [x.split(" ").map(Number), y.split(" ").map(Number)]
  return p1.length === p2.length && p1.every((n, i) => Number.isFinite(n) && Math.abs(n - p2[i]) <= 4)
}

// Two looks that differ in one value, and only a little: 4 px, or a color that is near. A value
// that is a token itself is another variant, not a slip.
function oneApart(usual, mine) {
  const [name, x, y] = differs(usual, mine) ?? []
  if (name === undefined) return false
  if (name === "radius") return typeof x === "number" && typeof y === "number" && Math.abs(x - y) <= 4 && !RADIUS.includes(y)
  if (typeof x === "number") return Math.abs(x - y) <= 4
  return nearText(String(x), String(y))
}
const show = (value) => (rgba(String(value)) ? hex(rgba(String(value))) : value)

// A text of 1 px is for screen readers only: it is not a text of the screen.
function dropUnseenTexts(nodes) {
  for (const node of nodes) if (node.text !== undefined && (node.rect[2] <= 1 || node.rect[3] <= 1)) delete node.text
}

// The theme of the board has the most of its colors. Under half: not a screen of the app, and no
// theme.
function themeOf(nodes) {
  const used = [...new Set(nodes.filter((n) => !n.system).flatMap((n) => [n.bg, ...(n.text === undefined ? [] : [n.color])]))].map(rgba).filter(opaque)
  const known = (palette) => used.filter((color) => palette.has(key(color))).length
  const palette = PALETTES[themeIds.toSorted((a, b) => known(PALETTES[b]) - known(PALETTES[a]))[0]]
  return known(palette) < used.length / 2 ? undefined : palette
}

// Is the test true for an element that the node is in.
function up(nodes, node, test) {
  for (let at = nodes[node.parent]; at; at = nodes[at.parent]) if (test(at)) return true
  return false
}

// Each check of one element of a board. Its look goes to the looks of all boards.
function auditNode(board, { width, nodes }, node, children, palette, looks) {
  checkSpace(board, node, nodes)
  checkStack(board, children)
  checkRadius(board, node)
  checkType(board, node)
  checkColor(board, node, palette)
  checkContrast(board, node, node.disabled || up(nodes, node, (at) => at.disabled), palette)
  checkOverflow(board, node, width, up(nodes, node, (at) => at.overflow === "auto" || at.overflow === "scroll"))
  checkCenter(board, node, children.length === 1 && children[0].kids === 0 ? children[0] : undefined)
  checkColumn(board, node, children)
  const look = node.parent !== null && painted(node) && !node.picture && node.rect[2] > 0 && lookOf(node, children)
  if (look) looks.push({ board, node, value: look })
}

// The checks of one board. A board or a part that is not of the app is listed, not measured.
function auditBoard(board, { width, nodes }, edges, looks) {
  dropUnseenTexts(nodes)
  markPictures(nodes)
  if (nodes[0].system) {
    skipped.push({ board, what: "the board", why: OTHER_FONT })
    return
  }
  const palette = themeOf(nodes)
  if (!palette) {
    skipped.push({ board, what: "the board", why: "over half of its colors are not tokens" })
    return
  }
  const kids = new Map()
  for (const node of nodes) kids.set(node.parent, [...(kids.get(node.parent) ?? []), node])
  for (const node of nodes) {
    if (node.system) {
      if (!nodes[node.parent].system) skipped.push({ board, what: nameOf(node), why: OTHER_FONT })
      continue
    }
    const children = (kids.get(node.id) ?? []).filter((child) => !child.system)
    auditNode(board, { width, nodes }, node, children, palette, looks)
  }
  edgesOf(board, nodes, width, edges)
}

// The checks of each board, then the checks of one pattern for all boards.
function audit(measured) {
  const edges = new Map()
  const looks = []
  // Apple, "Typography": the least size of a text on iOS is 11.
  for (const style of STYLES) if (style.size < 11) report("tokens.json", "type", { text: style.name }, `size ${style.size}`, "11 or more")
  for (const [board, screen] of Object.entries(measured)) auditBoard(board, screen, edges, looks)
  const near = (usual, mine) => Math.abs(usual - mine) >= 1 && Math.abs(usual - mine) <= 3
  for (const { name, uses } of edges.values()) {
    slips(uses, { within: near, check: "alignment", both: true, say: (mine, usual) => [`${mine} px from the ${name}`, `${usual} px`] })
  }
  slips(looks, {
    within: oneApart,
    check: "consistency",
    say: (mine, usual) => {
      const [name, found, want] = differs(mine, usual)
      return [`${name} ${show(found)}`, `${name} ${show(want)}`]
    },
  })
}

// ---- The report ----

// Writes the corrections into the boards. A fault with no one value stays for a person.
function fix(measured) {
  const byBoard = new Map()
  const now = findings.filter(({ fixes }) => fixes.length > 0)
  for (const { board, fixes } of now) {
    const bySrc = byBoard.get(board) ?? new Map()
    byBoard.set(board, bySrc)
    for (const { src, ...change } of fixes) {
      const list = bySrc.get(src) ?? []
      const id = JSON.stringify(change)
      if (!list.some((each) => each.id === id)) bySrc.set(src, [...list, { ...change, id }])
    }
  }
  const same = (text, color) => key(rgba(text) ?? []) === key(color)
  const result = { done: 0, files: [], findings: now }
  for (const [board, bySrc] of byBoard) {
    if (bySrc.size === 0) continue
    const file = `${board}.dc.html`
    const { html, done } = correct(fs.readFileSync(path.join(designs, file), "utf8"), measured[board].nodes, bySrc, same)
    if (done === 0) continue
    fs.writeFileSync(path.join(designs, file), html)
    result.done += done
    result.files.push(file)
  }
  return result
}

// With --fix: correct, measure the changed boards again, and audit again, until nothing changes.
// A correction can show a next fault, so one pass is not always the end.
const browser = openBrowser()
const corrected = { values: 0, boards: new Set(), lines: new Map() }
let measured
try {
  measured = await measureAll(browser, boards)
  audit(measured)
  for (let pass = 0; flags.fix && pass < 5; pass += 1) {
    const { done, files, findings: applied } = fix(measured)
    if (done === 0) break
    corrected.values += done
    files.forEach((file) => corrected.boards.add(file))
    // Each kind of correction, with its boards: the work list for the code of the screens.
    for (const { board, found, want } of applied) {
      if (!files.includes(`${board}.dc.html`)) continue
      const line = `${found} is now ${want}`
      corrected.lines.set(line, (corrected.lines.get(line) ?? new Set()).add(board))
    }
    Object.assign(measured, await measureAll(browser, files))
    findings.length = 0
    skipped.length = 0
    audit(measured)
  }
} finally {
  await browser.close()
}
const few = (list, most) => list.slice(0, most).join(", ") + (list.length > most ? ` and ${list.length - most} more` : "")
const faults = new Map()
for (const { board, check, element, found, want } of findings) {
  const id = [check, found, want].join("\u0000")
  const fault = faults.get(id) ?? { check, found, want, elements: new Set(), boards: new Set() }
  faults.set(id, fault)
  fault.elements.add(element)
  fault.boards.add(board)
}
const rows = [...faults.values()].map((fault) => ({ ...fault, elements: [...fault.elements], boards: [...fault.boards] }))
if (flags.json) fs.writeFileSync(flags.json, JSON.stringify({ faults: rows, notMeasured: skipped, corrected: [...corrected.lines].map(([change, boards]) => ({ change, boards: [...boards] })) }, null, 2))

const all = Object.keys(measured).length
const bad = new Set(findings.map(({ board }) => board)).size
console.log(rows.length > 0 ? `FAIL: ${rows.length} faults on ${bad} of ${all} boards` : `PASS: ${all} boards, no fault`)
for (const check of [...new Set(rows.map((row) => row.check))].sort()) {
  const mine = rows.filter((row) => row.check === check).toSorted((a, b) => b.boards.length - a.boards.length)
  console.log(`\n${check}: ${mine.length}`)
  for (const row of mine) console.log(`  ${row.found}. Use ${row.want}.\n    ${few(row.elements, 3)} on ${few(row.boards, 3)}`)
}
if (skipped.length > 0) console.log("\nnot measured:")
for (const line of new Set(skipped.map(({ what, why }) => `${what}: ${why}`))) {
  console.log(`  ${line} [${skipped.filter(({ what, why }) => `${what}: ${why}` === line).map(({ board }) => board).join(", ")}]`)
}
if (flags.fix) {
  console.log(`\ncorrected: ${corrected.values} values on ${corrected.boards.size} boards`)
  for (const [line, on] of [...corrected.lines].toSorted((a, b) => b[1].size - a[1].size)) console.log(`  ${line} [${few([...on], 3)}]`)
}
process.exit(rows.length > 0 ? 1 : 0)

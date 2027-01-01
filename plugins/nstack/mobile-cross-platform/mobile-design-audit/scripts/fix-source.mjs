// Corrects values in the source of one board: the inline style of the n-th tag of the screen.
// audit-boards.mjs gives the corrections.

const TAG = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g
const STYLE = /\sstyle\s*=\s*("([^"]*)"|'([^']*)')/
const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g
const px = (value) => (value === null ? "auto" : value === 0 ? "0" : `${value}px`)

// Four values in the order of CSS, in the shortest form.
function short([a, b, c, d]) {
  if (a === b && b === c && c === d) return a
  if (a === c && b === d) return `${a} ${b}`
  return b === d ? `${a} ${b} ${c}` : `${a} ${b} ${c} ${d}`
}

// Takes out each declaration that `own` matches, and puts `name: value` in the place of the first.
function put(rules, own, name, value) {
  const at = rules.findIndex(([prop]) => own(prop))
  const rest = rules.filter(([prop]) => !own(prop))
  rest.splice(at === -1 ? rest.length : at, 0, [name, value])
  return rest
}

const PLACES = {
  text: (prop) => prop === "color",
  fill: (prop) => prop === "background" || prop === "background-color",
  border: (prop) => prop.startsWith("border") && !prop.includes("radius"),
  ring: (prop) => prop === "box-shadow",
}
const FALLBACK = { text: "color", fill: "background-color", border: "border-color" }

// One correction on the declarations of one tag. Returns undefined when it cannot be made.
function apply(rules, fix, same) {
  if (fix.kind === "box") return put(rules, (prop) => prop === fix.prop || prop.startsWith(`${fix.prop}-`), fix.prop, short(fix.sides.map(px)))
  if (fix.kind === "gap") return put(rules, (prop) => ["gap", "row-gap", "column-gap"].includes(prop), "gap", fix.values[0] === fix.values[1] ? px(fix.values[0]) : fix.values.map(px).join(" "))
  if (fix.kind === "radius") return put(rules, (prop) => /^border(-\w+-\w+)?-radius$/.test(prop), "border-radius", short(fix.values))
  if (fix.kind === "set") return Object.entries(fix.set).reduce((all, [name, value]) => put(all, (prop) => prop === name, name, value), rules)
  if (fix.kind === "top") {
    const top = rules.find(([prop, value]) => prop === "top" && /^-?[\d.]+px$/.test(value))
    return top && put(rules, (prop) => prop === "top", "top", px(Math.round((parseFloat(top[1]) + fix.by) * 100) / 100))
  }
  if (fix.kind === "color") {
    let found = false
    const next = rules.map(([prop, value]) => {
      if (!PLACES[fix.use](prop)) return [prop, value]
      return [prop, value.replace(COLOR, (color) => (same(color, fix.from) ? ((found = true), fix.to) : color))]
    })
    if (found) return next
    return FALLBACK[fix.use] && put(rules, (prop) => prop === FALLBACK[fix.use], FALLBACK[fix.use], fix.to)
  }
  return undefined
}

// `nodes` are the measured elements ({ src, tag }), `fixes` is a Map of src to corrections, and
// `same(text, color)` compares a color in the source with a measured color.
// Returns { html, done, failed }. A source that does not match the measurements stays as it is.
export function correct(html, nodes, fixes, same) {
  const start = html.search(/<main\b/i)
  const tags = []
  TAG.lastIndex = start
  for (let match = TAG.exec(html); match && start !== -1; match = TAG.exec(html)) {
    if (match[0].startsWith("<!--")) continue
    tags.push({ at: match.index, text: match[0], name: (match[1] ?? match[2]).toLowerCase() })
  }
  const all = [...fixes.values()].flat().length
  if (nodes.some((node) => tags[node.src]?.name !== node.tag)) return { html, done: 0, failed: all }
  let [out, done] = [html, 0]
  // From the last tag to the first, so each place in the text stays right.
  for (const [src, list] of [...fixes].sort((a, b) => b[0] - a[0])) {
    const tag = tags[src]
    const style = STYLE.exec(tag.text)
    let rules = (style?.[2] ?? style?.[3] ?? "")
      .split(/;(?![^(]*\))/)
      .map((rule) => rule.trim())
      .filter(Boolean)
      .map((rule) => [rule.slice(0, rule.indexOf(":")).trim().toLowerCase(), rule.slice(rule.indexOf(":") + 1).trim()])
    const before = done
    for (const fix of list) {
      const next = apply(rules, fix, same)
      if (next) [rules, done] = [next, done + 1]
    }
    if (done === before) continue
    const text = `${rules.map(([prop, value]) => `${prop}: ${value}`).join("; ")};`
    const quote = style?.[3] === undefined ? '"' : "'"
    const changed = style
      ? tag.text.replace(STYLE, () => ` style=${quote}${text}${quote}`)
      : tag.text.replace(/\s*\/?>$/, (end) => ` style="${text}"${end}`)
    out = out.slice(0, tag.at) + changed + out.slice(tag.at + tag.text.length)
  }
  return { html: out, done, failed: all - done }
}

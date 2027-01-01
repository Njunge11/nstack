// Runs in the page of one board, from audit-boards.mjs. Gives the box, the style and the text of
// each element of the screen, as JSON, when the page and its fonts are there.
(() => {
  const round = (n) => Math.round(n * 100) / 100
  const px = (value) => round(parseFloat(value) || 0)
  const sides = (cs, name, end = "") =>
    ["Top", "Right", "Bottom", "Left"].map((side) => px(cs[`${name}${side}${end}`]))
  const CONTROL =
    'a[href],button,input,select,textarea,[role="button"],[role="link"],[role="switch"],[role="radio"],[role="checkbox"],[role="tab"],[role="menuitem"]'
  // An element that is not shown, or that is not a part of the screen, is not measured.
  const absent = (cs, tag) =>
    cs.display === "none" || cs.visibility === "hidden" || ["script", "style", "link", "helmet", "title"].includes(tag)
  // The name of an element in a finding: its label, or the start of its text.
  const label = (el) => (el.getAttribute("aria-label") ?? el.textContent ?? "").replaceAll(/\s+/g, " ").trim().slice(0, 40)

  function measure() {
    const root = document.querySelector("main") ?? document.body
    const origin = root.getBoundingClientRect()
    const box = (rect) => [
      round(rect.left - origin.left),
      round(rect.top - origin.top),
      round(rect.width),
      round(rect.height),
    ]
    const nodes = []
    // The place of each element in the source of the board: the screen is 0, its first tag is 1.
    const order = new Map([root, ...root.querySelectorAll("*")].map((el, index) => [el, index]))

    // The text that the element holds itself, with the box of its lines.
    function ownText(el) {
      const range = document.createRange()
      const rects = []
      let text = ""
      for (const child of el.childNodes) {
        if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue
        text += child.textContent
        range.selectNodeContents(child)
        rects.push(...range.getClientRects())
      }
      if (rects.length === 0) return undefined
      const left = Math.min(...rects.map((r) => r.left))
      const top = Math.min(...rects.map((r) => r.top))
      const right = Math.max(...rects.map((r) => r.right))
      const bottom = Math.max(...rects.map((r) => r.bottom))
      return {
        text: text.replaceAll(/\s+/g, " ").trim(),
        rect: box({ left, top, width: right - left, height: bottom - top }),
        lines: new Set(rects.map((r) => Math.round(r.top))).size,
        first: rects[0],
      }
    }

    // What is painted under the text, from the text down, and whether something covers it.
    function under(el, first) {
      const x = first.left + Math.min(first.width / 2, 4)
      const y = first.top + first.height / 2
      const stack = document.elementsFromPoint(x, y)
      const at = stack.indexOf(el)
      if (at === -1) return undefined
      const paint = (each) => {
        const cs = getComputedStyle(each)
        return { bg: cs.backgroundColor, image: cs.backgroundImage !== "none" }
      }
      const covered = stack
        .slice(0, at)
        .filter((each) => !el.contains(each))
        .map(paint)
        .some(({ bg, image }) => image || !/, 0\)$|^transparent$/.test(bg))
      return { covered, layers: stack.slice(at).map(paint) }
    }

    // The type of the text of an element, and what is under the text.
    function type(el, cs, text, alpha) {
      return {
        text: text.text,
        textRect: text.rect,
        lines: text.lines,
        color: cs.color,
        alpha,
        family: cs.fontFamily.split(",")[0].replaceAll(/["']/g, "").trim(),
        size: px(cs.fontSize),
        weight: Number(cs.fontWeight),
        lineHeight: cs.lineHeight === "normal" ? null : px(cs.lineHeight),
        spacing: cs.letterSpacing === "normal" ? 0 : px(cs.letterSpacing),
        under: under(el, text.first),
      }
    }

    function walk(el, parent, hidden, opacity) {
      const cs = getComputedStyle(el)
      const tag = el.tagName.toLowerCase()
      if (absent(cs, tag)) return
      const ariaHidden = hidden || el.getAttribute("aria-hidden") === "true"
      const alpha = opacity * (parseFloat(cs.opacity) || 0)
      // An svg, and an element with role="img", is one picture: its inside is not measured.
      const picture = tag === "svg" || el.getAttribute("role") === "img"
      const text = picture ? undefined : ownText(el)
      const auto = (side) => el.style[`margin${side}`] === "auto"
      const id = nodes.length
      nodes.push({
        id,
        src: order.get(el),
        parent,
        tag,
        picture,
        rect: box(el.getBoundingClientRect()),
        label: label(el),
        kids: el.children.length,
        display: cs.display,
        position: cs.position,
        direction: cs.flexDirection,
        justify: cs.justifyContent,
        align: cs.alignItems,
        textAlign: cs.textAlign,
        padding: sides(cs, "padding"),
        margin: sides(cs, "margin").map((value, i) => (auto(["Top", "Right", "Bottom", "Left"][i]) ? null : value)),
        gap: [px(cs.rowGap), px(cs.columnGap)],
        border: sides(cs, "border", "Width"),
        borderColor: cs.borderTopColor,
        radius: ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((corner) => cs[`border${corner}Radius`]),
        bg: cs.backgroundColor,
        image: cs.backgroundImage !== "none",
        shadow: cs.boxShadow,
        overflow: cs.overflowX,
        clip: ["hidden", "clip"].includes(cs.overflowX),
        ellipsis: cs.textOverflow === "ellipsis",
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        control: el.matches(CONTROL),
        disabled: el.matches('[disabled],[aria-disabled="true"]'),
        hidden: ariaHidden,
        ...(text && type(el, cs, text, alpha)),
      })
      if (picture) return
      for (const child of el.children) walk(child, id, ariaHidden, alpha)
    }

    walk(root, null, false, 1)
    return JSON.stringify({ width: round(origin.width), height: round(origin.height), nodes })
  }

  const loaded = document.readyState === "complete" ? Promise.resolve() : new Promise((done) => window.addEventListener("load", done))
  // An animation moves and scales its element, so each one is put at a fixed time: a finite one
  // at its end, an endless one at its start. The measure is then the same in each run.
  const still = () => {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getComputedTiming().endTime === Infinity) {
        animation.pause()
        animation.currentTime = 0
      } else animation.finish()
    }
  }
  // An app draws each line at its line height. A browser makes a line higher when a part of it has
  // another font (a figure in a sentence), and each block under it is then 1 px low. For the
  // measure, such a part adds nothing to its line.
  const family = (el) => getComputedStyle(el).fontFamily
  const level = () => {
    // Each element of a board is an HTML or an SVG element, and each has a style.
    /** @type {NodeListOf<HTMLElement | SVGElement>} */
    const all = (document.querySelector("main") ?? document.body).querySelectorAll("*")
    for (const el of all) {
      if (getComputedStyle(el).display === "inline" && el.parentElement && family(el) !== family(el.parentElement)) el.style.lineHeight = "0"
    }
  }
  return loaded.then(() => document.fonts.ready).then(still).then(level).then(measure)
})()

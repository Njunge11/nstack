---
name: frontend-authoring-custom
description: The rules for a genuinely new compound component — own state, a keyboard map, a render prop — the skeleton, the prop types, the render prop, state, data attributes, and accessibility. Use when no shadcn component or composition covers the need and you author or review a custom one. Invoke it before you write the component.
user-invocable: false
---

# Authoring a custom component (rare)

Only when shadcn genuinely lacks the component AND you were told to
build custom. These are the components.build patterns, stated as
build instructions.

## Building the component's skeleton

- One exported component wraps one element. A wrapper that renders two
  elements blocks per-part styling and forces prop drilling — split it.
- Build the compound pattern: a `Root` container owns shared state in
  Context; named parts read it. `Root` extends the native attributes of
  its element.
- Name parts with the standard vocabulary: `Root`, `Item`, `Trigger`
  (initiates the action), `Content` (the shown/hidden body),
  `Header`/`Body`/`Footer`, `Title`, `Description`.
- `Trigger` renders a `button` by default, handles the click, manages
  focus, and carries the ARIA wiring (`aria-expanded`,
  `aria-controls`). `Content` renders conditionally and carries its
  ARIA attributes.

## Typing the props

- Extend the wrapped element:
  `type CardProps = React.ComponentProps<"div"> & { … }`.
- Export every prop type, named `<ComponentName>Props`.
- Spread props last, so callers can override:

```tsx
// Wrong: caller's className is discarded
<div {...props} className="border p-4" />

// Right: caller wins
<div className={cn("border p-4", className)} {...rest} />
```

- Do not use prop names that collide with HTML attributes: `heading`,
  not `title`, on a div-based component.
- Document each custom prop with JSDoc, including `@default`.

## The `render` prop

- Implement it with Base UI's `useRender` and `mergeProps`
  (base-ui.com/react/utils). A repo still on Radix uses `asChild`
  with Radix `Slot`.
- A button never contains a button.
- When the rendered element is not natively interactive, add the
  semantics back: role, keyboard handling, accessible name.
- Never create the rendered component type inside render — keep it
  a stable reference.

## State

- Support controlled and uncontrolled callers with Base UI's prop
  names: `value` + `onValueChange` for controlled, `defaultValue` for
  uncontrolled. Call `onValueChange` on every change. Base UI exports
  no hook for this: the kit (`packages/ui`) holds one, written once.
- Expose state for styling as data attributes, in Base UI's
  vocabulary: `data-open`/`data-closed`, `data-checked`/
  `data-unchecked`, `data-active`, `data-disabled`, and
  `data-popup-open` on a trigger. A repo still on Radix uses
  `data-state`.
- Give every part `data-slot`, kebab-case, named by purpose:
  `data-slot="submit-button"`, never `blueButton` or a generic
  `button`.
- Decision line: props carry variants, sizes, and behavior;
  data attributes carry interaction state for styling; `data-slot`
  carries identity for parent targeting. Never add a per-state
  className prop.

## Accessibility — yours to implement

- Semantic HTML first. Use ARIA to enhance, never to replace; do not
  change native semantics unless necessary; never hide a focusable
  element from assistive technology.
- Declare and implement the keyboard map of the matching WAI-ARIA APG
  pattern (w3.org/WAI/ARIA/apg/patterns) before shipping: Tab moves
  into and out of the widget at one stop. A single-select group (the
  radio group pattern: a rating, a segmented choice) moves focus and
  the selection together on the arrow keys, wraps at the ends, checks
  the focused item on Space, and enters on the checked item. List-like
  parts (listbox, menu, tabs) add Home/End. Enter/Space activates a
  button; Escape dismisses a popup.
- Focus management: set initial focus on open; roving tabindex
  (`0` active, `-1` others) for composite widgets; trap focus in modal
  surfaces; return focus to the trigger on close.
- Modal surfaces: `role="dialog"` + `aria-modal="true"` +
  `aria-labelledby` pointing at the title.
- Form parts: `<label htmlFor>`; `aria-invalid` + `aria-errormessage`
  on errors, with the error text in `role="alert"`;
  `<fieldset>`/`<legend>` for groups.
- Async status announces itself: `role="status"` +
  `aria-live="polite"` for progress, `role="alert"` for errors,
  `aria-busy="true"` while loading.
- Contrast: 4.5:1 for normal text, 3:1 for large text and non-text
  indicators.

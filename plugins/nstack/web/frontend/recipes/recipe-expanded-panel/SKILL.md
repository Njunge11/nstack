---
name: recipe-expanded-panel
description: The rules for a fullscreen or expanded mode of a panel, as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Expanded and fullscreen panels

For a panel with a maximize mode: an editor, a preview, a chat panel, a side workspace. The app has one mechanism and one shared component for it: codebases grow one version per surface and pay for each difference. Each comment in an example is a rule.

## The mechanism

```tsx
// Expanding changes the layout, never adds an overlay. The panel stays mounted and in the flow, and the classes change
// at the nearest container that holds the panel and its siblings: its slot grows, the siblings shrink or hide.
// No portal, no position: fixed, no second copy of the content. A remount loses the draft of an editor and the scroll
// of a chat on each toggle, and a portal brings back the overlay event problems ("Outside clicks", frontend-standards).

// One expanded boolean with one owner, the component that holds the container: never a set of flags
// (previewOpen && isFullscreen && isVisible). It moves to the URL only when the mode must survive a reload.
const [expanded, setExpanded] = useState(false);

<div className="flex min-h-0 flex-1 flex-col md:flex-row">
  <main className={cn("min-w-0 flex-1", expanded && "hidden")}>…page content…</main>
  {/* Below the width where the panel can sit beside the page (often lg; md here), it takes the full width.
      Choose that width on purpose. */}
  <aside className={cn("w-full md:w-96 md:shrink-0", expanded && "md:w-full")}>
    <EditorPanel /> {/* the same component in both modes, once in the tree, under the same parent */}
  </aside>
</div>
```

## The shell

```tsx
// components/ui/panel.tsx: the app's one expandable panel (frontend-authoring-custom).
// The first expandable panel makes it, and each later surface reuses it: never a second version.
<Panel expanded={expanded} onExpandedChange={setExpanded}>
  <PanelHeader>
    {/* The toggle is an icon button in the panel's header: aria-label "Expand panel" / "Collapse panel", and aria-expanded={expanded}.
        Below the width where the panel sits beside the page, the toggle goes away: there is nothing more to take. */}
    <PanelExpandToggle className="hidden md:inline-flex" />
  </PanelHeader>
  <PanelBody>…</PanelBody>
</Panel>

// Escape collapses: the panel owns one keydown listener while it is expanded (the keyboard is its outside system).
useEffect(() => {
  if (!expanded) return;
  const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
  document.addEventListener("keydown", onKey);
  return () => document.removeEventListener("keydown", onKey);
}, [expanded]);
```

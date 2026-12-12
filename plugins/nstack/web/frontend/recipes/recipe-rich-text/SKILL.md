---
name: recipe-rich-text
description: The rules for rich text editing with Lexical, as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Rich text editing (Lexical)

For each rich text surface: a description editor, an email composer, an editable document. Library: `lexical` and `@lexical/react`. Each comment in an example is a rule.

## One editor, composed per surface

```tsx
// The app has one editor, a compound RichTextEditor of the kit: never a second editor for a second surface.
// Its root owns the LexicalComposer and the initialConfig (namespace, theme, onError, nodes).
// The theme maps Lexical's node classes to the kit's tokens and type scale.
<LexicalComposer initialConfig={initialConfig}>
  {/* RichTextPlugin always has its ErrorBoundary. */}
  <RichTextPlugin contentEditable={<ContentEditable />} ErrorBoundary={LexicalErrorBoundary} />
  <HistoryPlugin />
  …the plugins that the surface composes
</LexicalComposer>
```

```tsx
// Each feature is a pair, its plugin and its toolbar control, and the surface lists the pairs it offers:
// it decides by composing, never through a mode prop.
// A control never renders without its plugin, and a plugin with state that the user sees gets its control.
<RichTextEditor value={value} onValueChange={onChange}>
  <RichTextEditorToolbar>
    <BoldFeature.ToolbarItem />
    <ItalicFeature.ToolbarItem />
    <LinkFeature.ToolbarItem />
  </RichTextEditorToolbar>
  <RichTextEditorContent />
  <LinkFeature.Plugin />
</RichTextEditor>
// The email composer is short, as above. The job description editor adds ListFeature, HeadingFeature,
// MarkdownShortcutFeature. A chat composer has a compact toolbar; bare notes have markdown shortcuts and no toolbar.
```

```tsx
// The editor is a flex column. The toolbar is a static header, and the content below it is the only scroll container,
// so the toolbar never moves. No sticky toolbar: sticky binds to the nearest ancestor with overflow hidden, scroll or
// auto (MDN, position), so one wrapper with overflow: hidden makes it stick to the wrong box.
<div className="flex h-full flex-col">
  <RichTextEditorToolbar>…</RichTextEditorToolbar>
  <div className="min-h-0 flex-1 overflow-y-auto"><ContentEditable /></div>
</div>
```

## The stored state

```tsx
// The editor-state JSON is the source of truth: store it, and restore from it.
// HTML into Lexical is for a paste only, never the restore path: a round trip through HTML loses data.
const stored = JSON.stringify(editorState.toJSON());
editor.setEditorState(editor.parseEditorState(stored));

// A consumer that only renders (a public page, an email body) gets HTML or markdown made at save time
// ($generateHtmlFromNodes, $convertToMarkdownString): never in onChange, where it exports the whole document on each keystroke.

// In a form, the editor is a Controller field: OnChangePlugin writes the JSON into field.onChange.
// The editor owns the keystroke state: never copy it into page state on each keystroke.
<OnChangePlugin onChange={(editorState) => field.onChange(JSON.stringify(editorState.toJSON()))} />
```

## Streamed AI text

```tsx
// Never parse the whole text on each stream chunk: a full markdown parse per chunk is quadratic and freezes a long answer.
// While it streams, the text shows in a read-only markdown view and the editor cannot be edited.
// When the stream ends, the text goes into the editor once, and editing comes back.
editor.update(() => $convertFromMarkdownString(fullText, TRANSFORMERS));
editor.setEditable(true);
```

The editor loads with `next/dynamic` on a surface where it is not the main content: its bundle is large.

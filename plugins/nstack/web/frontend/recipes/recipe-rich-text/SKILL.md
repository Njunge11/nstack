---
name: recipe-rich-text
description: The rules for rich text editing with Lexical extensions, as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Rich text editing (Lexical)

For each rich text surface: a description editor, an email composer, an editable document. Library: `lexical`, `@lexical/react` and the `@lexical/*` extension packages. Each comment in an example is a rule.

## One editor, composed per surface

```tsx
// components/ui/rich-text-editor.tsx: the app has one editor, a compound RichTextEditor of the kit.
// Never a second editor for a second surface.
// Build with LexicalExtensionComposer, never LexicalComposer: "You should prefer using extensions over plugins
// where available" (lexical.dev/docs/react/plugins).
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryExtension } from "@lexical/history";
import { RichTextExtension } from "@lexical/rich-text";
import { configExtension, defineExtension } from "lexical";

function RichTextEditor({ value, onValueChange, features, children }: RichTextEditorProps) {
  // The editor reads its first value once, and owns the state after that.
  const [extension] = useState(() =>
      defineExtension({
        name: "app/rich-text",
        namespace: "app/rich-text",
        theme, // maps Lexical's node classes to the kit's tokens and type scale
        // The editor-state JSON is the source of truth: the editor starts from it.
        $initialEditorState: value,
        dependencies: [
          RichTextExtension,
          HistoryExtension,
          ...features.map((feature) => feature.extension),
          configExtension(ValueExtension, { onChange: onValueChange }),
        ],
      }),
  );

  // The editor is a flex column. The toolbar is a static header, and the content below it is the only scroll
  // container, so the toolbar never moves. No sticky toolbar: sticky binds to the nearest ancestor with overflow
  // hidden, scroll or auto (MDN, position), so one wrapper with overflow: hidden makes it stick to the wrong box.
  return (
    <LexicalExtensionComposer extension={extension} contentEditable={null}>
      <div className="flex h-full flex-col">
        <RichTextEditorToolbar>{features.map((feature) => <feature.ToolbarItem key={feature.name} />)}</RichTextEditorToolbar>
        <div className="min-h-0 flex-1 overflow-y-auto"><ContentEditable aria-label="Text" /></div>
      </div>
      {/* A plugin with no extension (MarkdownShortcutPlugin) renders as a child of the composer. */}
      {children}
    </LexicalExtensionComposer>
  );
}
```

```tsx
// Each feature is a pair: its extension and its toolbar control. A control never renders without its extension,
// and an extension with state that the user sees gets its control.
export const LinkFeature = { name: "link", extension: LinkExtension, ToolbarItem: LinkToolbarItem };

// features/jobs/ui/job-form.tsx, a surface
// On a surface where the editor is not the main content, it loads with next/dynamic: its bundle is large.
const RichTextEditor = dynamic(() => import("@/components/ui/rich-text-editor").then((mod) => mod.RichTextEditor));

// The surface lists the features it offers: it decides by composing, never through a mode prop.
<RichTextEditor value={stored} onValueChange={field.onChange} features={[BoldFeature, ItalicFeature, LinkFeature]} />
// The email composer is short, as above. The job description editor adds lists and headings. A chat composer has a
// compact toolbar; bare notes have markdown shortcuts and no toolbar.
```

## The stored state

```ts
// The editor writes its JSON on each change, from an update listener in an extension.
// The editor owns the keystroke state: never copy it into page state on each keystroke. In a form, onChange is the
// field.onChange of a Controller.
const ValueExtension = defineExtension({
  name: "app/value",
  config: { onChange: (_json: string) => {} },
  register: (editor, config) =>
    editor.registerUpdateListener(({ editorState }) => config.onChange(JSON.stringify(editorState.toJSON()))),
});

// A consumer that only renders (a public page, an email body) gets HTML or markdown made at save time
// ($generateHtmlFromNodes, $convertToMarkdownString): never in the update listener, where it exports the whole
// document on each keystroke. HTML into Lexical is for a paste only, never the restore path: Lexical's docs make
// JSON "the format for saving and restoring a document".
```

## Streamed AI text

```tsx
// Never parse the whole text on each stream chunk: a full markdown parse per chunk is quadratic and freezes a long answer.
// While it streams, the text shows in a read-only markdown view and the editor cannot be edited.
// When the stream ends, the text goes into the editor once, and editing comes back.
editor.update(() => $convertFromMarkdownString(fullText, TRANSFORMERS));
editor.setEditable(true);
```

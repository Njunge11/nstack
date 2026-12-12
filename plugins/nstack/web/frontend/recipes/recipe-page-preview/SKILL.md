---
name: recipe-page-preview
description: The rules for a live preview of rendered output beside an editor, as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Live page preview

For a live preview of rendered output beside an editor: a product page, an email, a public page that the user configures. Each comment in an example is a rule.

## The preview is the real page component

```tsx
// The rendering of the previewed page is one shared component: it takes its data as props and fetches nothing.
// The public page feeds it query data, and the preview feeds it the live draft (form.watch(), the editor state).
// Never a lookalike copy of the page: it drifts from the page within a week.
// Never a second app in an iframe, synced with postMessage: it loads a whole app to show a changed title.
// When the public page and the editor are two features, the component and its theme scope go to components/ui/ (web-structure).
<div className="overflow-y-auto rounded-lg border">
  {/* The target's theme scope (its data-theme or theme class), so tokens and fonts resolve as on the real page. */}
  <div data-theme="storefront">
    {/* No debounce on the render: each keystroke paints with no network request. Debounce only a slow derivation on
        the way in (markdown to HTML, syntax colors), with the draft and commit of recipe-search-and-filters. */}
    <ProductPage {...draftValues} />
  </div>
</div>
```

## Device widths

Media queries follow the real viewport: a 375 px box in a desktop page still gets the desktop styles. So a device toggle uses a resizable iframe of the same origin: a small preview route of the same app renders the same shared component, and the toggle sets the iframe's width. Storybook does the same: its viewport feature adjusts "the dimensions of the iframe your story is rendered in". The iframe scales to fit its slot with a CSS scale. Never start a second deployed app for this.

```tsx
// The one iframe mounts with the preview pane, not on the toggle: an iframe loads at once by default (MDN, loading),
// so the route is loaded while the user still edits.
// The toggle changes the CSS width only. Never change src, and never remount through a key: both reload the document.
<iframe ref={iframeRef} src="/preview/product" title="Preview" className={widthClass[device]} />

// The draft goes in through the window of the same origin, never by a reload:
// the route registers a setter (window.__updatePreview = setProps), and the parent calls it.
iframeRef.current?.contentWindow?.__updatePreview(draft);
```

The preview route holds the shared component and its theme scope only: no app shell, no provider that it does not need. Its scripts are the same app's, already in the browser cache.

## Foreign HTML

Pasted or user-submitted markup never reaches `dangerouslySetInnerHTML` raw. React: "If the HTML inside isn't trusted (for example, if it's based on user data), you risk introducing an XSS vulnerability."

```tsx
// Part of the page's own content (a pasted product description that the public page shows inline):
// the shared component sanitizes it with DOMPurify, the sanitizer that OWASP recommends, so the preview and the page
// run the same sanitizer. The server also sanitizes it when it saves.
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(description) }} />

// A separate document (an email body, a whole HTML page): a sandboxed iframe isolates its styles and its scripts.
<iframe srcDoc={emailHtml} sandbox="" title="Email preview" />
```

---
name: recipe-chat
description: The frontend recipe for a chat or AI surface — AI SDK + AI Elements. Gives the build order, the common failures, and the Verify list. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Chat and AI surfaces (AI SDK + AI Elements)

Use this recipe for a chat panel, an assistant surface, or any
streamed AI output. Libraries: `ai` + `@ai-sdk/react` (the
`useChat` + transport API of AI SDK 5 and later; verified on
`ai@7` / `@ai-sdk/react@4`) and the AI Elements registry.

## Build order

1. **Install from the registry — never hand-roll chat UI.**
   `npx ai-elements@latest` adds the components (default:
   `components/ai-elements/`); they are shadcn-based, fully
   composable, and streaming-aware. Bubbles, autoscroll, loading
   states, and streamed-markdown rendering are solved problems —
   `Conversation` (+ `ConversationContent`,
   `ConversationScrollButton`), `Message` (+ `MessageContent`,
   `MessageResponse` for streamed markdown — the older registry
   called it `Response`), `PromptInput` (+ `PromptInputSubmit`),
   `Shimmer`, `Tool`, `Reasoning`, `Sources` exist.

2. **Wire `useChat` with a transport.** `useChat` does NOT own
   the input — hold it in local state and send explicitly:

   ```tsx
   const [input, setInput] = useState("");
   const { messages, sendMessage, status, stop, error } = useChat({
     transport: new DefaultChatTransport({ api: "/api/chat" }),
   });
   ```

3. **Render messages as parts, through a card map.** A
   `UIMessage` carries a `parts` array; never treat a message as
   one text string. Each part type has one card module, and one
   map goes from part type to card. The transcript looks each
   part up and renders it. Unknown types render nothing:

   ```tsx
   // ui/app-message.ts
   type AppDataParts = { product: ProductData; order: OrderData };
   export type AppMessage = UIMessage<unknown, AppDataParts>;
   export type AppMessagePart = AppMessage["parts"][number];
   export type CardType = "text" | `data-${keyof AppDataParts}`;
   export type Card = { Component: (props: { part: AppMessagePart }) => ReactNode };

   // ui/cards/index.ts — the only file that names every card
   export const CARDS = {
     text: textCard,
     "data-product": productCard,
     "data-order": orderCard,
   } satisfies Record<CardType, Card>;

   // ui/transcript.tsx — no `part.type ===` branch anywhere
   const cardFor: Partial<Record<AppMessagePart["type"], Card>> = CARDS;
   function MessagePart({ part }: { part: AppMessagePart }) {
     const card = cardFor[part.type];
     return card ? <card.Component part={part} /> : null;
   }
   ```

   Key the map by the types the surface renders (`CardType`),
   not by `AppMessagePart["type"]`: a `UIMessage` part union also
   holds `reasoning`, `file`, `step-start`, `source-url`,
   `tool-*` and more, so `Record<AppMessagePart["type"], …>`
   demands a card for each and fails the typecheck. `satisfies
   Record<CardType, Card>` fails the typecheck on a data part type with
   no card, so a new type cannot ship unrendered; the widened
   `cardFor` lookup returns `undefined` for every other type, so
   it renders nothing. Each card narrows its own part
   (`part.type === "data-order"`) inside its module. A `switch` on
   `part.type` is acceptable only while a surface has three part
   types or fewer; a fourth type moves it to the map.

4. **Scrolling belongs to `Conversation`.** It wraps the messages,
   scrolls to the bottom on new content, and shows the scroll
   button when the user has scrolled up. Never write a scroll
   `useEffect` over `messages`.

5. **Status drives the composer.** `status` is `"submitted"`,
   `"streaming"`, `"ready"`, or `"error"`: while
   submitted/streaming, show a pending indicator and swap send
   for a stop button wired to `stop()` —
   `<PromptInputSubmit status={status} onStop={stop} />` does the
   swap (it is a stop button while generating only when `onStop`
   is passed); on error, surface `error` with a retry
   (`regenerate()`) — a chat failure is inline in the
   conversation, not a route boundary.

6. **Structured AI output is typed data parts, one card each.**
   The server streams `data-*` parts. Each `data-*` type is one
   card folder (placement: the `web-structure` skill's
   `ui/cards/<card>/` entry), and the folder holds
   everything that type needs: the component, an
   `apply(state, part)` when the part changes client state, and
   the click handlers. The card
   imports from the surface (its state type, its hooks); nothing
   in the surface imports a card except the map. A new card is
   one folder and one map line, and no existing file changes.
   A form inside a card follows the `recipe-form-with-mutation` skill; streamed
   markdown renders through `MessageResponse`, never through a
   hand-parsed accumulator (the rich-text recipe's streaming
   rule). Handlers a card needs from the surface (send, open a
   panel, a mutation) arrive through one typed context scoped to
   that surface: not one prop per card, and not one context
   shared by every chat surface in the app.

7. **React to a part's arrival where the stream delivers it.**
   `useChat` calls `onData` for every data part; an app with its
   own stream reducer sees the same arrival as an event. Run a
   card's `apply` and any state change there. Never watch
   `messages` in a `useEffect` to notice that a part arrived:
   the stream already delivers the arrival to a callback, so no
   effect is needed, and `frontend-standards` ("Effects and state") allows an effect only for an
   external system the component must subscribe to itself. The
   surface's persistence (a saved thread) runs once when the
   turn ends, in `onFinish` or the stream reducer's end-of-turn
   branch, not in `onData`.

8. **A docked chat panel is an expanded-panel surface.** Its
   collapse/expand follows the `recipe-expanded-panel` skill — the same mounted
   component in every mode, so the input draft and scroll
   position survive toggling.

## Don't — common failures

- Don't hand-roll bubbles, autoscroll, or a streaming markdown
  renderer — install the registry components.
- Don't manage chat scroll with a `useEffect` on `messages`.
- Don't render a message as a single string — iterate `parts`
  and look each one up in the card map; unknown types render
  nothing.
- Don't add a `part.type ===` branch to the transcript, or a
  handler named after a card to the surface, for a new part
  type — add a card folder and a map line.
- Don't watch `messages` in a `useEffect` to react to a part's
  arrival — react in `onData` or the stream reducer.
- Don't leave send active while streaming — swap it for `stop()`.
- Don't route a chat error to the route boundary — it renders
  inline in the conversation with a retry.
- Don't fork an AI Elements component to restyle it — they are
  shadcn components; pass `className`, compose parts.

## Verify

- [ ] Conversation, message, input, and response rendering come
      from the registry components, not hand-rolled markup.
- [ ] Messages render through the card map; the transcript has
      no `part.type ===` branch past three types; unknown part
      types render nothing.
- [ ] Every `data-*` type has one folder under `ui/cards/` and
      one map line; `satisfies Record<…>` fails on a missing one.
- [ ] Adding a card touched one folder and the map, and no other
      file.
- [ ] No `useEffect` reads `messages`; parts are applied in
      `onData` or the stream reducer.
- [ ] `status` is wired: loader while streaming, stop button
      live, send disabled; `error` surfaces inline with retry.
- [ ] No scroll effects; `Conversation` owns scrolling.
- [ ] Every streamed `data-*` type has a typed renderer.
- [ ] If docked/expandable, the panel follows the expanded-panel
      recipe (one mounted component; draft survives toggling).

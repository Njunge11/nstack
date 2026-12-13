---
name: recipe-chat
description: The rules for a chat or AI surface — AI SDK + the AI Elements of shadcn/ui — as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Chat and AI surfaces (AI SDK + shadcn/ui AI Elements)

For a chat panel, an assistant surface, or any streamed AI output. Libraries: `ai` and `@ai-sdk/react` (`useChat` with a transport, AI SDK 5 and later), and the AI Elements of shadcn/ui (ui.shadcn.com/docs/ai-elements). Each comment in an example is a rule.

## The components come from shadcn/ui

AI Elements are patterns built from shadcn/ui components.

```sh
# The shadcn CLI copies each part into the kit: Message Scroller, Message, Bubble, Input Group, and the patterns
# of the catalog (trace brings Reasoning, Tool and Sources; Tool also uses code-block).
# Never hand-write the bubbles, the scroll, a loading state or a markdown renderer for a stream.
# Never fork a part to restyle it: pass className and compose the parts.
npx shadcn@latest add message-scroller message bubble input-group trace code-block

# New code never installs from elements.ai-sdk.dev: deprecated since the end of November 2026, and its docs say
# "New projects should install AI Elements from shadcn/ui instead".
# A repo that already has components/ai-elements/ keeps it, or rebuilds each file with the migration prompt of its pattern page.
```

## The chat

```tsx
// useChat does not own the input: the input is local state, and the composer sends it.
const [input, setInput] = useState("");
const { messages, sendMessage, status, stop, error, regenerate } = useChat({
  transport: new DefaultChatTransport({ api: "/api/chat" }),
  // A part's arrival runs where the stream delivers it: in onData, or in the event of the app's own stream reducer.
  // Never an effect that watches messages (frontend-standards, "Effects and state").
  onData: (part) => applyPart(part),
  // The surface saves the thread once, when the turn ends: in onFinish or the end-of-turn branch of the reducer, never in onData.
  onFinish: () => saveThread(),
});

// Message Scroller owns the scroll: autoScroll follows the reply while the person stays at the live edge,
// and the person's turn is the scroll anchor. Never a scroll effect over messages.
<MessageScrollerProvider autoScroll>
  <MessageScroller>
    <MessageScrollerViewport>
      <MessageScrollerContent>
        {messages.map((message) => (
          <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.role === "user"}>
            {/* The person's turn is a Bubble with align="end". The agent's turn is its parts. */}
            <Message align={message.role === "user" ? "end" : "start"}>
              <MessageContent>
                {message.parts.map((part, i) => <MessagePart key={i} part={part} />)}
              </MessageContent>
            </Message>
          </MessageScrollerItem>
        ))}
        {/* An error shows in the thread with a retry, never on the route's error page. */}
        {error && <ChatError onRetry={() => regenerate()} />}
      </MessageScrollerContent>
    </MessageScrollerViewport>
    <MessageScrollerButton />
  </MessageScroller>
</MessageScrollerProvider>

<form onSubmit={(e) => { e.preventDefault(); sendMessage({ text: input }); setInput(""); }}>
  <InputGroup>
    <InputGroupTextarea aria-label="Message" value={input} onChange={(e) => setInput(e.target.value)} />
    <InputGroupAddon align="block-end">
      {/* While the status is "submitted" or "streaming", a pending indicator shows, and the send button is a stop
          button that calls stop(). */}
      {status === "submitted" || status === "streaming" ? (
        <InputGroupButton type="button" size="icon-sm" aria-label="Stop" onClick={() => stop()}><SquareIcon /></InputGroupButton>
      ) : (
        <InputGroupButton type="submit" size="icon-sm" aria-label="Send" disabled={!input.trim()}><ArrowUpIcon /></InputGroupButton>
      )}
    </InputGroupAddon>
  </InputGroup>
</form>
```

## Each part renders through the card map

```tsx
// ui/app-message.ts
type AppDataParts = { product: ProductData; order: OrderData };
export type AppMessage = UIMessage<unknown, AppDataParts>;
export type AppMessagePart = AppMessage["parts"][number];
// The map is keyed by the types that the surface renders. A UIMessage part union also holds reasoning, file,
// step-start, source-url, tool-* and more, so Record<AppMessagePart["type"], Card> asks for a card for each.
export type CardType = "text" | `data-${keyof AppDataParts}`;
export type Card = { Component: (props: { part: AppMessagePart }) => ReactNode };

// ui/cards/index.ts: the one file that names every card.
// satisfies fails the typecheck on a data part with no card, so a new part type cannot ship unrendered.
export const CARDS = {
  text: textCard,
  "data-product": productCard,
  "data-order": orderCard,
} satisfies Record<CardType, Card>;

// ui/transcript.tsx: a message is its parts, never one string. Each part is looked up in the map,
// and a type with no card renders nothing. No part.type === branch here: a switch is fine only while
// the surface has three part types or fewer.
const cardFor: Partial<Record<AppMessagePart["type"], Card>> = CARDS;
function MessagePart({ part }: { part: AppMessagePart }) {
  const card = cardFor[part.type];
  return card ? <card.Component part={part} /> : null;
}
```

## One card is one folder

```tsx
// ui/cards/order/: each data-* part type is one folder (web-structure), and it holds all that the type needs.
// A new card is one folder and one map line, and no other file changes.
//   order-card.tsx   the component and its click handlers
//   apply.ts         apply(state, part), only when the part changes client state

// ui/cards/order/order-card.tsx
// A card imports from the surface (its state type, its hooks). Nothing in the surface imports a card, except the map.
import { useChatActions } from "../../chat-actions";

function OrderCard({ part }: { part: AppMessagePart }) {
  // The handlers that a card needs from the surface (send, open a panel, a mutation) come through one typed context
  // of that surface: not one prop for each card, and not one context for every chat surface of the app.
  // The surface never gets a handler named after a card.
  const { openPanel } = useChatActions();
  if (part.type !== "data-order") return null; // the component narrows its own part
  return <Button onClick={() => openPanel({ orderId: part.data.id })}>Open order</Button>;
}
export const orderCard = { Component: OrderCard } satisfies Card;

// ui/cards/text/text-card.tsx
// Streamed markdown renders through Streamdown, as the Message pattern says: never a parser of the text so far.
function TextCard({ part }: { part: AppMessagePart }) {
  return part.type === "text" ? <Streamdown>{part.text}</Streamdown> : null;
}
```

A form in a card follows `recipe-form-with-mutation`. A docked chat panel is an expanded panel (`recipe-expanded-panel`): the same mounted component in each mode, so the draft and the scroll survive a toggle.

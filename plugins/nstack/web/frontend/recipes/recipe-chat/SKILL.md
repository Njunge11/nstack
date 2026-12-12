---
name: recipe-chat
description: The rules for a chat or AI surface — AI SDK + AI Elements — as annotated examples. Use when you build or review that surface. Invoke it before you write the code.
user-invocable: false
---

# Recipe: Chat and AI surfaces (AI SDK + AI Elements)

For a chat panel, an assistant surface, or any streamed AI output. Libraries: `ai` and `@ai-sdk/react` (`useChat` with a transport, AI SDK 5 and later), and the AI Elements registry. Each comment in an example is a rule.

## The components come from the registry

`npx ai-elements@latest` adds the components to `components/ai-elements/`. They are shadcn components that know the stream: `Conversation` (`ConversationContent`, `ConversationScrollButton`), `Message` (`MessageContent`, `MessageResponse` for streamed markdown), `PromptInput` (`PromptInputSubmit`), `Shimmer`, `Tool`, `Reasoning`, `Sources`. Never hand-write bubbles, the scroll, a loading state or a markdown renderer for a stream. Never fork one to restyle it: pass `className` and compose the parts.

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

// Conversation owns the scroll: it follows new content and shows the scroll button when the user scrolls up.
// Never a scroll effect over messages.
<Conversation>
  <ConversationContent>
    {messages.map((message) => (
      <Message key={message.id} from={message.role}>
        <MessageContent>
          {message.parts.map((part, i) => <MessagePart key={i} part={part} />)}
        </MessageContent>
      </Message>
    ))}
    {/* An error shows in the conversation with a retry, never on the route's error page. */}
    {error && <ChatError onRetry={() => regenerate()} />}
  </ConversationContent>
  <ConversationScrollButton />
</Conversation>

<PromptInput onSubmit={…}>
  {/* While the status is "submitted" or "streaming", a pending indicator shows and the send button is a stop button.
      PromptInputSubmit swaps them only when it has onStop. */}
  <PromptInputSubmit status={status} onStop={stop} />
</PromptInput>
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

- Each `data-*` part type is one folder, `ui/cards/<card>/` (`web-structure`). It holds all that the type needs: the component, which narrows its own part (`part.type === "data-order"`); an `apply(state, part)` when the part changes client state; and its click handlers. A new card is one folder and one map line, and no other file changes.
- A card imports from the surface (its state type, its hooks). Nothing in the surface imports a card, except the map. The surface never gets a handler named after a card.
- The handlers that a card needs from the surface (send, open a panel, a mutation) come through one typed context of that surface: not one prop for each card, and not one context for every chat surface of the app.
- A form in a card follows `recipe-form-with-mutation`. Streamed markdown renders through `MessageResponse`, never a parser of the text so far.
- A docked chat panel is an expanded panel (`recipe-expanded-panel`): the same mounted component in each mode, so the draft and the scroll survive a toggle.

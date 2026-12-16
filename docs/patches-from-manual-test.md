# Patches from the manual test

Faults found by hand in a built app, and the rule each one adds to a jig skill. Each row is a patch to write later. No row is applied yet.

Status: `open` (not in a skill) · `done` (in a skill, with the release).

## Frontend

### 1. Sign-in pages: one shared look, field height `h-11`
- **Fault:** the stock `Input` and `Button` are `h-8`. On a sign-in card they look short beside a sibling app's card.
- **Rule:** the fields, labels and buttons of a sign-in card come from one shared constant (`h-11` input, `h-11` button), in one package for each app. Each sign-in page (sign-in, forgot, reset, invite setup, set up authenticator) uses one card frame.
- **A part that shows in two places** (inside the sign-in card and on an app page) gets the card height through a data attribute on the card and an `in-data-*` variant (`in-data-auth-card:h-11`), not through a second copy of the part.
- **Target:** `frontend-standards` (one shared look per surface; `in-data-*` for a part with two contexts).
- **Status:** open

### 2. One-time code field
- **Fault:** six joined boxes; the person must press a button after the sixth digit; a wrong code stays in the boxes.
- **Rule:**
  - Separate boxes with a gap, built on the stock `InputOTP` parts, in one shared component.
  - Submit on the sixth digit: `onComplete={() => formRef.current?.requestSubmit()}` ("fires exactly once, on the transition into a full value").
  - Disable the field while the check runs.
  - After a wrong code: empty the boxes, focus them again, and clear the message when the person types.
  - `inputMode="numeric"`, `autoComplete="one-time-code"`.
  - No auto-submit where the code is one of two fields (a password and a code).
- **Sources:** input-otp docs, "Forms"; web.dev, "SMS OTP form best practices".
- **Target:** `recipe-form-with-mutation` (a section "One-time code field"), and an e2e helper note in `e2e-tests` (the test types the code and waits for the next screen, with no button press).
- **Status:** open

### 3. A nav item to a section index opens the first section
- **Fault:** "Settings" opened `/settings`, a page that drew nothing and then moved to the first section: a blank page, a second hop, and the same section for each role.
- **Rule:**
  - The nav item links straight to the first section that the person's permissions open, computed from the one list of sections with their permissions.
  - The index address still works: a server `redirect` in the page, never a client effect.
  - The index segment has its own `loading.tsx` in a route group, so a section keeps its own skeleton.
- **Source:** Next.js docs, "Redirecting" (`redirect` in a Server Component).
- **Target:** `recipe-tabs` (segmented sections as routes), or `recipe-page-with-data`.
- **Status:** open

### 4. Copy to clipboard
- **Fault:** "Copy codes" gave no sign that the copy happened; another copy button had an unhandled rejection.
- **Rule:**
  - One shared hook (`useCopy`) for each copy button. The button reads "Copied" or "Couldn't copy" for 2 seconds.
  - The copy runs in the click handler. No Effect.
  - `writeText` can reject, and `navigator.clipboard` is absent outside a secure context: catch both and show "Couldn't copy".
  - Many clicks: one timer id in a ref, cleared before each new one; the result of the newest click wins.
  - An empty `aria-live="polite"` region beside the button, present before its text changes.
  - No unmount cleanup for the timer: React 18 removed the setState-after-unmount warning, because "the workarounds make the code worse".
- **Sources:** MDN `Clipboard.writeText`; react.dev "You Might Not Need an Effect", `useRef`; React 18 Upgrade Guide; MDN `aria-live`.
- **Target:** `recipe-mutation-feedback` (feedback of a local action), and `frontend-standards` rule 20.
- **Status:** open

### 5. An Effect that is not needed
- **Fault:** the builder added an Effect for timer cleanup. Rule 20 of `frontend-standards` already forbids it, but no check caught it.
- **Rule:** before a `useEffect`, name the outside system that it synchronizes with. When there is none, there is no Effect. Add this as a Verify item of each recipe that has an event handler, and as a review item of `review-frontend-feature`.
- **Target:** `frontend-standards` (make rule 20 a review gate), `review-frontend-feature`.
- **Status:** open

### 5b. A scroll area clips the focus ring of its fields
- **Fault:** in a dialog, the fields sit in a scroll area (`overflow-y-auto`) with no padding. The left and right edges of each field's focus ring are cut off.
- **Rule:** the scroll body of a dialog spans the dialog from edge to edge and holds the dialog's padding itself, as the stock `DialogHeader` and `DialogFooter` do: shadcn's own example for the style (nova: `-mx-4 px-4`), plus `py-1` so that the ring of the first and the last field is whole. Never a made-up padding just for the ring (`-m-1 p-1`). A scroll body with its own padding (`px-6 py-5`) needs nothing.
- **Sources:** MDN `overflow`: "if one value is set to `visible`, that `visible` overflow direction will behave as `auto` if the other value is not `visible` or `clip`." shadcn `apps/v4/registry/bases/radix/examples/dialog-example.tsx`, "Scrollable Content" and "With Sticky Footer".
- **Target:** `recipe-edit-surfaces` (dialog with a scroll body), and a Verify item: "Tab through each field of a scroll area: no ring is cut off."
- **Status:** open

### 5c. A switch to another window refetches nothing
- **Fault:** a person moved a deal's stage in one window and switched to a second window of the app. The second window showed the old stage until a reload. TanStack v5 refetches on `visibilitychange` only, and a window that stays on the screen never fires it. A query younger than its `staleTime` (60 s) also does not refetch.
- **Rule:**
  - The browser's query client listens to `focus` beside `visibilitychange`, through `focusManager.setEventListener`, in the one QueryClient factory. The callback takes no argument, so TanStack reads the focus state again; a fetch already running is not sent twice when both events fire.
  - The queries that show a stage (a status, a badge, a step, a count per stage) refetch on each focus, also within `staleTime`: `queryClient.setQueryDefaults(trpc.<router>.<procedure>.pathKey(), { refetchOnWindowFocus: "always" })`, set once in the tRPC provider from a `createTRPCOptionsProxy`. Never a hand-written key, and never `"always"` on every query.
  - Not polling, and no push channel for this case: push (tRPC SSE subscriptions with Postgres `LISTEN/NOTIFY`) is a separate decision. `LISTEN` needs a session connection, not a transaction pooler.
- **Sources:** TanStack Query "Migrating to TanStack Query v5" (the `focus` event is no longer used); TanStack `focusManager` reference (`setEventListener`); TanStack `useQuery` reference (`refetchOnWindowFocus: "always"`); tRPC "TanStack React Query, usage" (`pathKey`).
- **Target:** `frontend-wiring` (the query client factory and the provider), and `frontend-standards` rule 44 (a stage query refetches on each focus).
- **Status:** open

## Backend

### 6. Generic words for a refused sign-in
- **Fault:** informal, app-made sentences ("That email or password isn't right.").
- **Rule:** one module holds each sentence of a refused sign-in, code or link. The same words for an unknown account and for a wrong password ("Incorrect email or password."). The same answer status for both.
- **Source:** OWASP Authentication Cheat Sheet, "Authentication and Error Messages".
- **Target:** `backend-standards` (a section "Authentication responses").
- **Status:** open

### 7. The same work for a known and an unknown account
- **Fault:** a reset request and a code request answered an unknown address after one read and a known address after several statements: a timing signal.
- **Rule:**
  - A request that must not tell whether an account exists runs the same reads for each address before it answers (against a fixed nil id when the account is not found).
  - Writes and the message stay on the known path only. Send the message after the response (`after`).
  - A unit test holds the statement count of each path.
- **Source:** OWASP Forgot Password Cheat Sheet ("Return a consistent message…", "responses return in a consistent amount of time").
- **Target:** `backend-standards` (with item 6), `backend-tests` (statement budget for each path).
- **Status:** open

### 8. Email: sender name and HTML templates
- **Fault:** the inbox showed "notifications" as the sender; each email was plain text.
- **Rule:**
  - A bare sender address gets the product name (`Name <address>`); a value that has a name stays.
  - Each email has a React Email template in the notify package: one layout and shared parts, a heading, a button for the main link with the link as text under it.
  - One email theme module holds the design system colors as hex values (email clients read no CSS variables), used through the `Tailwind` component with `pixelBasedPreset`.
  - The plain text stays the source: the subject and the text do not change, and the console sender and the e2e inbox read the text.
  - Render in the sender with `render`, and send `html` + `text`. A failed render sends the text alone.
  - The heading of an email whose subject holds a code does not repeat the code.
  - A preview script renders each template to a folder.
- **Sources:** React Email docs ("Tailwind", "render", pnpm monorepo setup); Resend API "Send email".
- **Target:** a new recipe (`recipe-email`), or `backend-standards` (notifications).
- **Status:** open

## Tests

### 9. Read the clipboard after the confirmation shows
- **Fault:** a flow read the clipboard at once after the click, with no wait.
- **Rule:** click, wait for the button to read "Copied", then read the clipboard.
- **Target:** `e2e-tests`, Review checklist item 3 (an example).
- **Status:** open

### 9b. No test checks a skeleton
- **Fault:** the skills tell a builder to prove a skeleton with a test. In one app this gave 2 unit test files, 21 e2e tests and 7 e2e steps that only hold a request back and check that a skeleton (or "no skeleton") shows, plus `expectDesign`/`shot` calls with `{ loading: true }`. These tests prove nothing a person needs, they cost run time, and the developer removed all of them. A skeleton with a disabled copy of a real button also broke 32 unit tests, which found the copy before the real button.
- **Rule:**
  - No unit test and no e2e test checks a skeleton or a loading state: not that it shows, not that it does not show, not its look against a design.
  - A skeleton is checked by reading its code against the real component: the same containers, sizes and labels (`frontend-standards` rule 51). The review does this, not a test.
  - A control in a skeleton (a disabled button, a tab) gets `aria-hidden` and `inert`, so a test and a screen reader find only the real control.
  - A test that checks that old rows stay while new rows load (keep-previous-data) asserts the rows and `aria-busy`, never a skeleton.
- **Target:**
  - `e2e-tests`: Review item 10 (remove "A loading state of a route is proved this way … assert the skeleton"), the design check (remove `{ loading: true }` for the design of a loading state), and the list of `E<n>` lines (no line for a loading state).
  - `recipe-search-and-filters` Verify list (the line "proved by an end-to-end test that holds … no skeleton shows").
  - `recipe-tabs` and `recipe-page-with-data` Verify lists (a skeleton is checked by review, not by a test).
  - `implementation-planner` (no Done item or `E<n>` line for a skeleton).
  - The repo `CLAUDE.md` template of `web-scaffold-repo` (the line "For the design of a loading state, pass `{ loading: true }`").
- **Status:** open

## Process

### 10. A manual test plan starts where the client starts
- **Fault:** the first plan had a "Set up" tab of data to prepare.
- **Rule:** the plan starts with the first account only. Each step names its exact file, address and the source of each code. The setup is part of the steps.
- **Target:** `implementation-planner` (a manual test plan, when asked), or no skill.
- **Status:** open

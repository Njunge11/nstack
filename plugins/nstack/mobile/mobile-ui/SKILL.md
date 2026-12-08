---
name: mobile-ui
description: How the UI of an Expo app is written with Expo Router, TanStack Query, TanStack Form, Expo UI and the Hono client. The only way. It gives how a screen is built from its design, the form, the list in pages, the search and the filters, the tabs, the drawer and the sheets, the chat screen, the queries and the mutations of TanStack Query, the four states of a screen, the sign-in button, and where each error shows. Use it before a screen, a form, a list, a search, a tab, a sheet, a navigation route, a data fetch or an error message of such an app is written, changed or reviewed, and when the developer gives the link of a design. It is not for the code of the Worker. Use it also to build the `## Frontend + Integration` section of an implementation checklist: its argument is the path of the checklist.
---

# Mobile UI

**Argument:** `$ARGUMENTS`
- The argument is `plan`: a general skill invoked this skill for the stack facts of the repo. Read `${CLAUDE_SKILL_DIR}/plan.md` in full with the Read tool, in one call. Then continue the work of the skill that invoked this one. Do no other part of this skill.
- The argument is the path of a checklist: build its `## Frontend + Integration` section. Read `${CLAUDE_SKILL_DIR}/build.md` in full with the Read tool, in one call, and follow it.
- No argument: the parts below are the rules of the code.

## The shared files

A **shared file** is a file that each project needs one time. Each shared file is a complete file in the `assets/` folder of this skill, at its path in the project. Never write a shared file by hand.

```
oxlint.config.mts                   the lint config of the project, with the lint rules of this skill
oxlint.syntax.mjs                   the lint rule that takes a selector
src/theme.ts                        the tokens
src/api/query-client.ts             `queryClient`, `onAppStateChange`, `useRefreshOnFocus`
src/components/states.tsx           `EmptyState`, `ErrorState`, `InlineError`, `OfflineState`, `Skeleton`
src/components/error-page.tsx       `ErrorBoundary`
src/components/toast.tsx            `Toast`, `showToast`
src/components/use-search.ts        `useSearch`, `useDebounce`
src/chat/ui/keyboard-padding.tsx    `KeyboardPaddingView`
```

The root layout, `src/app/_layout.tsx`: `QueryClientProvider` with `queryClient` is around the navigator, an effect starts `onAppStateChange`, and `Toast` is after the navigator.
```tsx
// src/app/_layout.tsx
import { onAppStateChange, queryClient } from "@/api/query-client"
import { Toast } from "@/components/toast"
// ...
  useEffect(() => {
    const subscription = AppState.addEventListener("change", onAppStateChange)
    return () => subscription.remove()
  }, [])
// ...
    <QueryClientProvider client={queryClient}>
      <Stack>
// ... each `Stack.Screen`: see part 5
      </Stack>
      <Toast />
    </QueryClientProvider>
```

## The files

```
src/app/                                          route files only
src/features/<feature>/ui/<feature>-screen.tsx    the screen
src/features/<feature>/ui/<part>.tsx              a part
src/features/<feature>/ui/<feature>.queries.ts    the queries file
src/features/<feature>/ui/cards/<card>.tsx        a chat card of the feature
src/features/<feature>/design/                    the source file and the picture of each screen
src/chat/ui/                                      the chat screen and its parts
src/components/                                   UI that two features or more use
src/api/client.ts                                 the typed client
src/api/auth-client.ts                            the sign-in client
src/api/<name>.queries.ts                         a queries file that two features use, or a feature and the root layout
```

- A feature is a folder. Each file of the feature is in it. The chat is not a feature: `src/chat/ui/` imports the cards of each feature.
- A route file is thin. It renders one screen and exports `ErrorBoundary`. It has no other code.
```tsx
// src/app/(tabs)/(todos)/index.tsx
import { TodosScreen } from "@/features/todos/ui/todos-screen"
export { ErrorBoundary } from "@/components/error-page"
export default function Todos() {
  return <TodosScreen status="open" />
}
```

- A feature never imports from a different feature. Shared UI moves to `src/components/`.
```ts
// ❌ in `src/features/lists/ui/`: an import from a different feature
import { TodoRow } from "@/features/todos/ui/todo-row"
// ✅ the shared UI is in `src/components/`
import { EmptyState, ErrorState, InlineError, OfflineState } from "@/components/states"
```

- UI code imports Worker code only with `import type`. Only a queries file imports the typed client. `bun run lint` refuses these two faults, and each fault of this skill that `oxlint.config.mts` has a message for. Run `bun run lint` before you say that the work is done. It must exit with 0.
```ts
// ❌ in a screen: Worker code as a value, and the typed client
import { TodoService } from "../api/todos.service"
import { api } from "@/api/client"
// ✅ in `src/api/client.ts`: Worker code as a type
import type { AppType } from "../server/index"
// ✅ in the queries file: the typed client
import { api } from "@/api/client"
```

## 1. A screen from its design

The developer gives the link of the canvas. Do these steps in this order.

1. Make a marker file. Then open the link in the Chrome of the developer. Click, in this order: "Share", "Export", "PNG", "Select all", "Export N PNGs (.zip)".
2. The canvas shows the dialog "Save this file?" after about 40 seconds. Tell the developer to click "Save file". This click is the one action of the developer. Never click it: a download is a protected action, and no setting permits it.
3. Wait for a `*-png*.zip` in the Downloads folder that is newer than the marker file. Never wait for a fixed name: Chrome adds ` (1)` to the name when an old file has the same name. Unzip the file with `zipfile` of Python. Never run `unzip`: on macOS it fails on the names.
4. Download `project/canvas.json` and each `project/*.dc.html` with the `read` action of the artifact tool, with the link.
5. Match each picture with its source file. The name of a picture is the `title` of its board in `canvas.json`. A source file with no board gives a picture with the name of the file.
6. Read each file that a source file names. `<dc-import name="Today" phase="...">` names the file `Today.dc.html` in the same folder, and a state of it.
7. Put the source file and the picture of each screen in the `design/` folder of the feature of the screen: `src/features/todos/design/Todos.dc.html` and `src/features/todos/design/Todos.png`.
```sh
touch /tmp/design-export.marker    # step 1, before the first click
until zip=$(find ~/Downloads -maxdepth 1 -name '*-png*.zip' -newer /tmp/design-export.marker | head -1); [ -n "$zip" ]; do sleep 2; done
python3 -c "import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$zip" /tmp/design-export
```

- Build the screen from the two. Take each exact value (a size, a color, a text) from the source file. Take the whole screen (the layout, the order of the elements) from the picture.
- A value of the design that is a token comes from `src/theme.ts`. Never write its number or its color in a screen.
```tsx
// ❌ the values of the design in the screen
row: { padding: 16, borderBottomWidth: 1, borderBottomColor: "#c6c6c8" },
// ✅ the tokens
row: { padding: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
```

- The build of a checklist runs no flow, no emulator and no build of the app: build the screen from the picture and the source file, and the developer compares the screen with the picture on a phone. The check below is only for a project whose developer asked for the flows.
- The check: take a screenshot of the built screen on the emulator, with `takeScreenshot` in a Maestro flow after the step that opens the screen. The name of the screenshot is the name of the picture: `Todos` for `Todos.png`. Compare the screenshot with the picture. Correct each difference. Repeat until no difference is left.
- Each run of the flows saves the screenshot at one path: `.e2e/<run>/<flow>/takeScreenshot/<Screen>.png`. `.e2e` is `testOutputDir` of `.maestro/config.yaml`, a shared file of the skill `mobile-tests`. `<run>` is the folder of one run: its name is the time of the run. `<flow>` is the name of the flow file. Never move a screenshot: the review opens the screenshot of the newest run at this path.
- The check is not a pixel check. Look for a difference that a person can see: a text, an element, an order, a spacing, a color. A native control (a header, a tab bar, a picker) keeps its native look.
```yaml
# src/features/todos/e2e/list-todos.yaml
- assertVisible: Call the bank
- takeScreenshot: Todos
# .maestro/config.yaml
testOutputDir: .e2e
```
```sh
find .e2e -path '*/takeScreenshot/Todos.png' | sort | tail -1    # the screenshot `Todos` of the newest run
```

- A state that no picture shows (empty, error, loading) is built with the shared state components of `src/components/states.tsx`: `EmptyState`, `ErrorState`, `InlineError`, `OfflineState`, and `Skeleton` for each bar of a skeleton. Never invent a new look for such a state, and never leave the state out. Name each such state in the report of the work.
```tsx
// src/features/todos/ui/todos-skeleton.tsx
        <View key={row} style={styles.row}>
          <Skeleton width="60%" />
        </View>
```

## 2. The data

**The typed client.** One typed client calls the Worker. Each request carries the session cookie.
```ts
// src/api/client.ts
import { hc } from "hono/client"
import type { AppType } from "../server/index"
import { authClient } from "./auth-client"
export const api = hc<AppType>(process.env.EXPO_PUBLIC_API_URL!, {
  headers: async () => ({ Cookie: await authClient.getCookie() }),
  init: { credentials: "omit" }
})
```

**A query.**
- Each query is one `queryOptions` in the queries file. A screen gives it to `useQuery`. A screen never writes a `queryKey` or a `queryFn`.
- A list in pages is an infinite query with a cursor: one `infiniteQueryOptions`.
- Infer the type of an answer from the route with `InferResponseType`. Never write an answer type by hand.
- Each filter value is in the query key.
- `placeholderData: keepPreviousData` keeps the old list on the screen while a new filter loads.
- The cache defaults are set one time, in the `QueryClient`. No query sets `staleTime`, `gcTime` or `retry`.
- One route has one query. When a second feature, or the root layout, reads a route that a feature reads already, the `queryOptions` moves to `src/api/<name>.queries.ts`, and each of them gives it to `useQuery`. Its key stays the same. Never write a second query of the same route: a second key is a second request and a second cache, and a write does not invalidate it.
```ts
// ❌ in `src/features/lists/ui/lists.queries.ts`: a second query of `GET /todos/:id`, with its own key
export const listTodoOptions = (id: number) =>
  queryOptions({
    queryKey: ["lists", "todo", id],
    queryFn: () => parseResponse(api.todos[":id"].$get({ param: { id: String(id) } }))
  })
// ✅ `todoOptions` moves to `src/api/todos.queries.ts`, and the two features import it
import { todoOptions } from "@/api/todos.queries"
```
```ts
// src/features/todos/ui/todos.queries.ts
export type TodoPage = InferResponseType<typeof api.todos.$get, 200>
export type Todo = TodoPage["items"][number]
export type TodoFilters = { q: string; status: "all" | "open" | "done" }
export const todoListOptions = (filters: TodoFilters) =>
  infiniteQueryOptions({
    queryKey: ["todos", "list", filters],
    queryFn: ({ pageParam }) => parseResponse(api.todos.$get({ query: { ...filters, cursor: pageParam } })),
    initialPageParam: "",
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    placeholderData: keepPreviousData
  })
export const todoOptions = (id: number) =>
  queryOptions({
    queryKey: ["todos", "detail", id],
    queryFn: () => parseResponse(api.todos[":id"].$get({ param: { id: String(id) } }))
  })
```

**A write.**
- The send of a form is a write.
- A write that makes a row sends the header `Idempotency-Key`: the route refuses a `POST` with no key. The key is a UUID: `Crypto.randomUUID()` of `expo-crypto`. The form makes the key one time, when it opens, and gives it to the write. A send again of the same form sends the same key, and the backend stores one row.
- A write invalidates the queries that it changes: `invalidateQueries` with the key of the feature.
- A write shows on the screen before the backend answers. `onMutate` puts the new value in the cache. When the write fails, `onError` puts the old value back and shows the toast.
```ts
export function useCreateTodo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ key, json }: { key: string; json: Pick<Todo, "title" | "priority"> }) =>
      parseResponse(api.todos.$post({ header: { "idempotency-key": key }, json })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
    onError: () => showToast("The todo was not saved. Try again.")
  })
}
// ...
export const useSetCompleted = () =>
  useMutation({
    mutationFn: (todo: Todo) => parseResponse(api.todos[":id"].$patch({ param: { id: String(todo.id) }, json: { completed: todo.completed } })),
    onMutate: async (newTodo, context) => {
      await context.client.cancelQueries({ queryKey: ["todos", "detail", newTodo.id] })
      const previousTodo = context.client.getQueryData(todoOptions(newTodo.id).queryKey)
      context.client.setQueryData(todoOptions(newTodo.id).queryKey, newTodo)
      return { previousTodo, newTodo }
    },
    onError: (err, newTodo, onMutateResult, context) => {
      context.client.setQueryData(todoOptions(newTodo.id).queryKey, onMutateResult?.previousTodo)
      showToast("The change was not saved. Try again.")
    },
    onSettled: (newTodo, error, variables, onMutateResult, context) => context.client.invalidateQueries({ queryKey: ["todos"] })
  })
```

**The `QueryClient`.** It is `queryClient` in `src/api/query-client.ts`, with the cache defaults. Data is fetched again at three events: the network returns (`onlineManager`), the app returns to the front (`onAppStateChange` in the root layout), a screen gets focus (`useRefreshOnFocus`). Each screen with a query calls `useRefreshOnFocus` with the name of its feature.
```tsx
// src/features/todos/ui/todos-screen.tsx
import { useRefreshOnFocus } from "@/api/query-client"
// ...
  useRefreshOnFocus("todos")
```

**A prefetch.** The next screen is prefetched where the person starts the move to it: `onPressIn` of the row.
```tsx
// src/features/todos/ui/todo-row.tsx
  const prefetch = () => {
    void queryClient.query(todoOptions(todo.id)).catch(noop)
  }
// ...
    <Link href={{ pathname: "/todos/[id]", params: { id: todo.id } }} asChild>
      <Pressable onPressIn={prefetch} style={styles.row}>
```

## 3. A screen with data

- Each screen has four states: loading, error, empty, content. Write them in this order.
- Loading: the first load shows a skeleton with the layout of the content, for example `TodosSkeleton`. Each bar is a `Skeleton`. Never a spinner (`ActivityIndicator`).
- Error: a load fails and the screen has no content. `ErrorState` is in the screen, with a retry.
- A refresh fails and old content exists: the content stays, with the small label `InlineError`.
- No network: never set `networkMode`. The query waits (`fetchStatus === "paused"`) and continues when the network returns.
- Empty: `ListEmptyComponent`. It shows only after a load with zero items.
- A long list is a `FlatList`. It gets the next page at its end: `onEndReached`. Pull to refresh is `RefreshControl`.
- Search is the search bar of the header: `useSearch` of `src/components/use-search.ts`.
- Search is debounced with `useDebounce` of the same file: the query key gets the text 300 ms after the last key, so one request goes out, not one for each key.
```tsx
// src/features/todos/ui/todos-screen.tsx
  const search = useSearch({ placeholder: "Search todos" })
  const q = useDebounce(search, 300)
  const { data, error, fetchStatus, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery(todoListOptions({ q, status }))
  useRefreshOnFocus("todos")
  if (data === undefined) {
    if (error) return <ErrorState message="The todos did not load. Check the network." onRetry={() => refetch()} />
    if (fetchStatus === "paused") return <OfflineState />
    return <TodosSkeleton />
  }
  return (
    <>
      {error && <InlineError message="The todos did not refresh. These are the saved todos." onRetry={() => refetch()} />}
      <FlatList
        data={data.pages.flatMap((page) => page.items)}
        keyExtractor={(todo) => String(todo.id)}
        renderItem={({ item }) => <TodoRow todo={item} />}
        ListEmptyComponent={<EmptyState message="No todos here. Add a todo." />}
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage() }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
      />
```

## 4. A form

- The controls are Expo UI components from `@expo/ui`: `TextInput`, `FieldGroup`, `Picker`, in one `Host`. The `value` of `TextInput` is the state of `useNativeState`, never a string and never `defaultValue`. `onChangeText` gives each change to the form. A field and its message are in one `Column`. A `Button` gets its text from `label`, and it is in the `FieldGroup`.
- The logic is TanStack Form: `useForm` and `form.Field`.
- The input check is a Standard Schema made with Effect Schema (`Schema.toStandardSchemaV1`), in `validators.onChange`. The app has no second schema library. The check runs while the person types. The message of a wrong input is at the field.
- The keyboard never covers the field in use: `KeyboardAvoidingView` with `behavior="padding"`. `useHeaderHeight` comes from `expo-router/react-navigation`.
- The send is a write: `onSubmit` calls `mutate`.
```tsx
// src/features/todos/ui/todo-fields.tsx
export function TitleField({ field }: { field: AnyFieldApi }) {
  const title = useNativeState<string>(field.state.value)
  return (
    <Column>
      <TextInput value={title} onChangeText={field.handleChange} placeholder="Title" />
      {!field.state.meta.isValid && <Text>{field.state.meta.errors.map((issue) => issue.message).join(", ")}</Text>}
    </Column>
  )
}
// ... in `PriorityField`
    <Picker selectedValue={field.state.value} onValueChange={field.handleChange}>
      <Picker.Item label="Low" value="low" />
      <Picker.Item label="Normal" value="normal" />
      <Picker.Item label="High" value="high" />
    </Picker>
```
```tsx
// src/features/todos/ui/todo-form.tsx
const TodoInput = Schema.Struct({ title: Schema.NonEmptyString.annotate({ message: "Write a title." }), priority: Schema.Literals(["low", "normal", "high"]) })
const todoSchema = Schema.toStandardSchemaV1(TodoInput)
const defaultValues: typeof TodoInput.Type = { title: "", priority: "normal" }
export function TodoForm() {
  const createTodo = useCreateTodo()
  const headerHeight = useHeaderHeight()
  // One key for this form: a send again stores one todo.
  const [key] = useState(() => Crypto.randomUUID())
  const form = useForm({
    defaultValues,
    validators: { onChange: todoSchema },
    onSubmit: ({ value }) => createTodo.mutate({ key, json: value }, { onSuccess: () => router.back() })
  })
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1 }}>
      <Host style={{ flex: 1 }}>
        <FieldGroup>
          <FieldGroup.Section title="New todo">
            <form.Field name="title">{(field) => <TitleField field={field} />}</form.Field>
            <form.Field name="priority">{(field) => <PriorityField field={field} />}</form.Field>
          </FieldGroup.Section>
          <Button label="Add" onPress={() => form.handleSubmit()} />
        </FieldGroup>
      </Host>
    </KeyboardAvoidingView>
```

- A form in steps is one form, with one `form.FormGroup` for each step. A step moves forward when its check passes: `onGroupSubmit`. The last step sends the form.
```tsx
// src/features/todos/ui/todo-steps.tsx
const Step1 = Schema.Struct({ title: Schema.NonEmptyString.annotate({ message: "Write a title." }) })
const Steps = Schema.Struct({ step1: Step1, step2: Schema.Struct({ priority: Schema.Literals(["low", "normal", "high"]) }) })
const step1Schema = Schema.toStandardSchemaV1(Step1)
const schema = Schema.toStandardSchemaV1(Steps)
const defaultValues: typeof Steps.Type = { step1: { title: "" }, step2: { priority: "normal" } }
// ... in the component: `const [step, setStep] = useState(0)`, and `validators: { onChange: schema }` in `useForm`
      {step === 0 ? (
        <form.FormGroup name="step1" validators={{ onChange: step1Schema }} onGroupSubmit={() => setStep(step + 1)}>
          {(group) => (
            <FieldGroup>
              <form.Field name="step1.title">{(field) => <TitleField field={field} />}</form.Field>
              <Button label="Next" onPress={() => group.handleSubmit()} />
            </FieldGroup>
          )}
        </form.FormGroup>
      ) : null}
      {step === 1 ? (
        <form.FormGroup name="step2">
          {() => (
            <FieldGroup>
              <form.Field name="step2.priority">{(field) => <PriorityField field={field} />}</form.Field>
              <Button label="Add" onPress={() => form.handleSubmit()} />
            </FieldGroup>
          )}
        </form.FormGroup>
      ) : null}
```

## 5. Navigation

- Navigation is file routes of Expo Router. Each route file is in `src/app/`.
- A sheet that is its own screen (a form, a picker, a filter) is a route with `presentation: "formSheet"`.
- A sheet whose content has its own navigation is a route folder with `presentation: "modal"`. Its `_layout.tsx` has its own `Stack`.
```tsx
// src/app/_layout.tsx
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="todos/new" options={{ presentation: "formSheet", sheetGrabberVisible: true, sheetAllowedDetents: [0.5, 1.0], title: "New todo" }} />
        <Stack.Screen name="todos/plan" options={{ presentation: "modal", headerShown: false }} />
```

- Tabs are native tabs: `NativeTabs` from `expo-router/native-tabs`.
```tsx
// src/app/(tabs)/_layout.tsx
    <NativeTabs>
      <NativeTabs.Trigger name="(todos)">
        <NativeTabs.Trigger.Label>Todos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
      </NativeTabs.Trigger>
```

- A side nav is the drawer: `Drawer` from `expo-router/drawer`.
```tsx
// src/app/archive/_layout.tsx
    <Drawer>
      <Drawer.Screen name="index" options={{ drawerLabel: "Done", title: "Done todos" }} />
      <Drawer.Screen name="all" options={{ drawerLabel: "All", title: "All todos" }} />
    </Drawer>
```

- Each route name is typed. The `href` of a route with a parameter is an object with `pathname` and `params`: see `todo-row.tsx` in part 2.
- A sheet that stays inside a screen (a panel over the content) is the `BottomSheet` of `@expo/ui`, with `isPresented` and `onDismiss`.
```tsx
// src/features/todos/ui/todo-screen.tsx
      <BottomSheet isPresented={isOpen} onDismiss={() => setIsOpen(false)} snapPoints={["half", "full"]}>
        <Column>
          <Text>{`Priority: ${todo.priority}`}</Text>
          <Text>{`Created: ${new Date(todo.createdAt).toLocaleDateString()}`}</Text>
        </Column>
      </BottomSheet>
```

## 6. The chat screen

- The chat screen connects with `useAgent` and `useAgentChat`, over a WebSocket. Pass `host`: a phone has no origin. Never call `useChat`.
- The parts of the chat screen: the message list is a `ScrollView` that scrolls to its end at each change of `messages`. The card of a tool is drawn from the output of the tool, when `part.state` is `"output-available"`. `KeyboardPaddingView` of `src/chat/ui/keyboard-padding.tsx` is the keyboard padding, at the end of the list and under the input.
- An error of a chat turn shows in the chat, at the message, with a retry: `regenerate`. The turn itself is in `mobile-agent`.
```tsx
// src/chat/ui/chat-screen.tsx
  const agent = useAgent({ agent: "ChatAgent", host: process.env.EXPO_PUBLIC_API_HOST })
  const { messages, error, sendMessage, regenerate } = useAgentChat({ agent })
// ... in an effect on `messages`
    scrollViewRef.current?.scrollToEnd({ animated: true })
// ...
      <ScrollView ref={scrollViewRef} keyboardDismissMode="interactive" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.messages}>
        {messages.map((m) => <Message key={m.id} message={m} />)}
        {error && <InlineError message="The reply stopped." onRetry={() => regenerate()} />}
        <KeyboardPaddingView />
      </ScrollView>
      <View style={styles.composer}>
        <TextInput style={styles.input} placeholder="Ask about the todos..." value={input} onChangeText={setInput} onSubmitEditing={submit} />
        <KeyboardPaddingView />
      </View>
// ... in `Message`, for each part of `message.parts`
        case "text":
          return isUser ? <UserMessage part={part} /> : <Text style={styles.text}>{part.text}</Text>
        case "tool-createTodo":
          return part.state === "output-available" ? <TodoCard {...(part.output as Todo)} /> : null
```

## 7. Errors: which one shows where

1. A wrong input: the message is at the field. See part 4.
2. A write fails: the toast (`showToast` of `src/components/toast.tsx`), and the old value comes back. See `onError` in part 2.
3. A load fails or a refresh fails: `ErrorState` or `InlineError`. See part 3.
4. No network: the query waits and continues. See part 3.
5. An error of a chat turn: in the chat, at the message. See part 6.
6. An error that the code did not expect: `ErrorBoundary` of the route, with a retry. Each route file exports it from `src/components/error-page.tsx`: see "The files".
7. An alert (`Alert.alert`) is only for critical information that needs an action, for example a loss of data that cannot be undone.
8. The text of an error says what happened and what the person can do. Never a code.
```tsx
// ❌ an alert for information, and a text with a code
Alert.alert("Error", `Request failed: ${error.status}`)
// ✅ an alert before a loss of data that cannot be undone
    Alert.alert("Delete this todo?", "You cannot undo this.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteTodo.mutate(id, { onSuccess: () => router.back() }) }
    ])
// ✅ a text that says what happened and what the person can do
    onError: () => showToast("The todo was not deleted. Try again.")
```

## 8. Sign-in

- The library is Better Auth with its Expo plugin. `scheme` is the `scheme` of `app.json`.
- The one provider is Google. The native Google SDK gives an ID token, and the app sends it to Better Auth.
```tsx
// src/api/auth-client.ts
export const authClient = createAuthClient({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  plugins: [expoClient({ scheme: "myapp", storagePrefix: "myapp", storage: SecureStore })]
})
// ... in `src/features/auth/ui/sign-in-screen.tsx`
    await GoogleSignin.hasPlayServices()
    const response = await GoogleSignin.signIn()
    if (isSuccessResponse(response) && response.data.idToken) {
      const { error } = await authClient.signIn.social({ provider: "google", idToken: { token: response.data.idToken } })
      if (!error) {
        router.replace("/")
      }
    }
```

- The session guards the routes in the root layout. `authClient.useSession()` gives the session. Each `Stack.Screen` of a person with a session is inside `Stack.Protected` with `guard={!!session}`. The sign-in screen is the route `src/app/sign-in.tsx`, inside `Stack.Protected` with `guard={!session}`. No screen checks the session, and no screen redirects a person: the guard does it.
- The splash screen stays until the session is known: no person with a session sees the sign-in screen for a moment.
```tsx
// src/app/_layout.tsx
import { SplashScreen, Stack } from "expo-router"
SplashScreen.preventAutoHideAsync()
// ... in the root layout
  const { data: session, isPending } = authClient.useSession()
  useEffect(() => {
    if (!isPending) {
      SplashScreen.hide()
    }
  }, [isPending])
// ...
      <Stack>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
```

## Review checklist
`bun run lint` cannot hold these rules. Check them by hand. Reject the change if an item is true.
1. A value of the design that is a token is written as a number in a screen.
2. A state that no picture shows is left out, or its look is not a shared state component of `src/components/states.tsx`.
3. A screen with a query does not have the four states (loading, error, empty, content), or its first load shows no skeleton.
4. A write does not invalidate the queries that it changes.
5. A write that fails shows no toast, or the old value does not come back.
6. A filter value is not in the query key.
7. The type of an answer is written by hand.
8. A route file has code that is not its one screen and the export of `ErrorBoundary`, or it does not export `ErrorBoundary`.
9. A feature imports from a different feature.
10. The text of an error has a code, or it does not say what happened and what the person can do.
11. `Alert.alert` shows information that needs no action.
12. A write that makes a row sends no `Idempotency-Key`, the key is not `Crypto.randomUUID()`, or a send again of the same form makes a new key.
13. Two queries read the same route with different keys.

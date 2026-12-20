// Each rule of the mobile config, run by the real oxlint on the real config, as an app runs it:
// one sample that the rule must flag and one near-identical sample that it must let pass.
import { execFile } from "node:child_process"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

const here = dirname(fileURLToPath(import.meta.url))

// A sample: the file it is linted as ({f} is a folder of its own) and its code. `siblings` are
// files next to it, such as the repo.ts that a service imports.
const at = (path, code, siblings = {}) => ({ path, code, siblings })

const service = "src/features/{f}/service.ts"
const repo = "src/features/{f}/repo.ts"
const data = "src/features/{f}/data.ts"
const input = "src/features/{f}/input.ts"
const screen = "src/features/{f}/screens/Screen.tsx"
const component = "src/components/{f}/Thing.tsx"
const lib = "src/lib/{f}/util.ts"
const agent = "src/features/{f}/agent.ts"
const layout = "src/app/{f}/_layout.tsx"

// A repo with two writes and a read, for the service samples.
const accountsRepo = `import { eq } from "drizzle-orm"
export async function withdraw(db: Db, id: number) {
  return span("x.repo.withdraw", { db, id }, async () => db.update(accounts).set({ amount: 1 }).where(eq(accounts.id, id)))
}
export async function deposit(db: Db, id: number) {
  return span("x.repo.deposit", { db, id }, async () => db.insert(accounts).values({ id }))
}
export async function balance(db: Db, id: number) {
  return span("x.repo.balance", { db, id }, async () => db.select().from(accounts).where(eq(accounts.id, id)))
}
export async function balances(db: Db, ids: number[]) {
  return span("x.repo.balances", { db, ids }, async () => db.select().from(accounts).where(inArray(accounts.id, ids)))
}
`

const restricted = (name, from, clean) => ({
  rule: "eslint(no-restricted-imports)",
  name: `${name} from ${from}`,
  message: name === "*" ? from : `'${name}'`,
  flagged: [
    at(lib, `import { ${name === "*" ? "x" : name} } from "${from}"\nexport const a = ${name === "*" ? "x" : name}`),
    // The screens have an override of the rule: the bans hold there too.
    at(screen, `import { ${name === "*" ? "x" : name} } from "${from}"\nexport const a = ${name === "*" ? "x" : name}`),
  ],
  clean: [at(screen, `${clean}\nexport const a = 1`)],
})

const CASES = [
  // Group 1: oxlint's own rules.
  {
    rule: "react(set-state-in-effect)",
    flagged: [at(component, `import { useEffect, useState } from "react"
export function Name({ first }: { first: string }) {
  const [name, setName] = useState("")
  useEffect(() => { setName(first.toUpperCase()) }, [first])
  return name
}`)],
    clean: [at(component, `import { useEffect, useState } from "react"
export function Name({ first }: { first: string }) {
  const [name, setName] = useState("")
  useEffect(() => subscribe((next: string) => setName(next)), [first])
  return name
}`)],
  },
  {
    rule: "react(no-deriving-state-in-effects)",
    flagged: [at(component, `import { useEffect, useState } from "react"
export function Name({ first }: { first: string }) {
  const [name, setName] = useState("")
  useEffect(() => { setName(first.toUpperCase()) }, [first])
  return name
}`)],
    clean: [at(component, `export function Name({ first }: { first: string }) {
  const name = first.toUpperCase()
  return name
}`)],
  },
  {
    rule: "react(set-state-in-render)",
    flagged: [at(component, `import { useState } from "react"
export function Count() {
  const [count, setCount] = useState(0)
  setCount(1)
  return count
}`)],
    clean: [at(component, `import { useState } from "react"
import { Text } from "react-native"
export function Count() {
  const [count, setCount] = useState(0)
  return <Text onPress={() => setCount(1)}>{count}</Text>
}`)],
  },
  {
    rule: "react(refs)",
    flagged: [at(component, `import { useRef } from "react"
import { Text } from "react-native"
export function Count() {
  const ref = useRef(0)
  return <Text>{ref.current}</Text>
}`)],
    clean: [at(component, `import { useRef } from "react"
import { Text } from "react-native"
export function Count() {
  const ref = useRef(0)
  return <Text onPress={() => { ref.current += 1 }}>count</Text>
}`)],
  },
  {
    rule: "react(purity)",
    flagged: [at(component, `import { Text } from "react-native"
export function Clock() {
  const now = Date.now()
  return <Text>{now}</Text>
}`)],
    clean: [at(component, `import { Text } from "react-native"
export function Clock() {
  return <Text onPress={() => console.log(Date.now())}>now</Text>
}`)],
  },
  {
    rule: "react(immutability)",
    flagged: [at(component, `import { Text } from "react-native"
export function List(props: { items: number[] }) {
  props.items = []
  return <Text>{props.items.length}</Text>
}`)],
    clean: [at(component, `import { Text } from "react-native"
export function List(props: { items: number[] }) {
  const items: number[] = []
  return <Text>{items.length + props.items.length}</Text>
}`)],
  },
  {
    rule: "react(static-components)",
    flagged: [at(component, `import { Text } from "react-native"
export function Page({ title }: { title: string }) {
  function Title() { return <Text>{title}</Text> }
  return <Title />
}`)],
    clean: [at(component, `import { Text } from "react-native"
function Title({ title }: { title: string }) { return <Text>{title}</Text> }
export function Page({ title }: { title: string }) {
  return <Title title={title} />
}`)],
  },
  {
    rule: "react-hooks(exhaustive-deps)",
    flagged: [at(component, `import { useEffect } from "react"
export function Live({ id }: { id: string }) {
  useEffect(() => subscribe(id), [])
  return null
}`)],
    clean: [at(component, `import { useEffect } from "react"
export function Live({ id }: { id: string }) {
  useEffect(() => subscribe(id), [id])
  return null
}`)],
  },
  {
    rule: "react(use-memo)",
    flagged: [at(component, `import { useMemo } from "react"
import { Text } from "react-native"
export function Total({ a }: { a: number }) {
  const x = useMemo(async () => { await a }, [a])
  return <Text>{String(x)}</Text>
}`)],
    clean: [at(component, `import { useMemo } from "react"
import { Text } from "react-native"
export function Total({ a }: { a: number }) {
  const x = useMemo(() => a + 1, [a])
  return <Text>{x}</Text>
}`)],
  },
  {
    rule: "react(preserve-manual-memoization)",
    flagged: [at(component, `import { useCallback } from "react"
export function useValues(props: number) {
  const values: number[] = []
  useHook()
  values.push(props)
  return useCallback(() => {
    doSomething()
    return [values]
  }, [values])
}`)],
    clean: [at(component, `import { useCallback } from "react"
export function useValues(props: number) {
  useHook()
  return useCallback(() => {
    doSomething()
    return [props]
  }, [props])
}`)],
  },
  {
    rule: "eslint(no-await-in-loop)",
    flagged: [at(service, `import { balance } from "./repo"
export async function total(db: Db, ids: number[]) {
  return span("{f}.service.total", { db, ids }, async () => {
    const rows = []
    for (const id of ids) rows.push(await balance(db, id))
    return rows
  })
}`, { "repo.ts": accountsRepo })],
    clean: [at(service, `import { balances } from "./repo"
export async function total(db: Db, ids: number[]) {
  return span("{f}.service.total", { db, ids }, async () => {
    const rows = await balances(db, ids)
    return rows
  })
}`, { "repo.ts": accountsRepo })],
  },
  {
    rule: "unicorn(prefer-string-starts-ends-with)",
    flagged: [at(lib, `export const isPlus = (phone: string) => /^\\+/.test(phone)`)],
    clean: [at(lib, `export const isPlus = (phone: string) => phone.startsWith("+")`)],
  },
  {
    rule: "unicorn(prefer-includes)",
    flagged: [at(lib, `export const hasAt = (text: string) => text.indexOf("@") !== -1`)],
    clean: [at(lib, `export const hasAt = (text: string) => text.includes("@")`)],
  },
  {
    rule: "unicorn(prefer-string-replace-all)",
    flagged: [at(lib, `export const dashes = (text: string) => text.replace(/ /g, "-")`)],
    clean: [at(lib, `export const dashes = (text: string) => text.replaceAll(" ", "-")`)],
  },
  {
    rule: "unicorn(prefer-regexp-test)",
    flagged: [at(lib, `export function isCode(text: string) { if (text.match(/^[A-Z]{3}\\d{3}$/)) return true; return false }`)],
    clean: [at(lib, `export function isCode(text: string) { if (/^[A-Z]{3}\\d{3}$/.test(text)) return true; return false }`)],
  },
  {
    rule: "typescript(no-deprecated)",
    flagged: [at(lib, `/** @deprecated Use query. */
function prefetchQuery() { return 1 }
function query() { return 2 }
export const a = [prefetchQuery(), query()].length`)],
    clean: [at(lib, `/** @deprecated Use query. */
function prefetchQuery() { return 1 }
function query() { return 2 }
export const a = [query()].length`)],
  },
  {
    rule: "typescript(switch-exhaustiveness-check)",
    flagged: [at(lib, `type State = "input-available" | "output-available" | "output-error"
export function label(state: State) {
  switch (state) {
    case "input-available": return "Working"
    case "output-available": return "Done"
  }
  return ""
}`)],
    clean: [at(lib, `type State = "input-available" | "output-available" | "output-error"
export function label(state: State) {
  switch (state) {
    case "input-available": return "Working"
    case "output-available": return "Done"
    case "output-error": return "Failed"
  }
}`)],
  },
  restricted("Animated", "react-native", `import Animated from "react-native-reanimated"`),
  restricted("LayoutAnimation", "react-native", `import { View } from "react-native"`),
  restricted("KeyboardAvoidingView", "react-native", `import { KeyboardAwareScrollView } from "react-native-keyboard-controller"`),
  restricted("useMemo", "react", `import { useState } from "react"`),
  restricted("useCallback", "react", `import { useState } from "react"`),
  restricted("memo", "react", `import { use } from "react"`),
  restricted("useEffect", "react", `import { useState } from "react"`),
  restricted("useLayoutEffect", "react", `import { useState } from "react"`),
  restricted("useInsertionEffect", "react", `import { useState } from "react"`),
  restricted("*", "expo-router/js-stack", `import { Stack } from "expo-router"`),
  restricted("useGlobalSearchParams", "expo-router", `import { useLocalSearchParams } from "expo-router"`),
  restricted("Gesture", "react-native-gesture-handler", `import { usePanGesture } from "react-native-gesture-handler"`),
  restricted("BaseButton", "react-native-gesture-handler", `import { GestureDetector } from "react-native-gesture-handler"`),
  restricted("RectButton", "react-native-gesture-handler", `import { GestureDetector } from "react-native-gesture-handler"`),
  restricted("BorderlessButton", "react-native-gesture-handler", `import { GestureDetector } from "react-native-gesture-handler"`),
  restricted("*", "agents/ai-react", `import { useAgentChat } from "@cloudflare/ai-chat/react"`),
  restricted("*", "agents/ai-chat-agent", `import { AIChatAgent } from "@cloudflare/ai-chat"`),
  {
    // The bans of the app code that were there before stay in the screens' override.
    rule: "eslint(no-restricted-imports)",
    name: "the server code in a screen",
    message: "@/server/db",
    flagged: [at(screen, `import { db } from "@/server/db"\nexport const a = db`)],
    clean: [at(screen, `import type { Db } from "@/server/db"\nexport const a: Db | undefined = undefined`)],
  },
  {
    // The icon files are generated (svgr): the import ban and the deprecation rule skip them.
    rule: "eslint(no-restricted-imports)",
    name: "all of react, outside the generated icons",
    flagged: [at(component, `import * as React from "react"\nexport const a = React`)],
    clean: [at("src/components/icons/Icons/{f}.tsx", `import * as React from "react"\nexport const a = React`)],
  },
  {
    rule: "typescript(no-deprecated)",
    name: "outside the generated icons",
    flagged: [at(component, `/** @deprecated Use y. */
function x() { return 1 }
export const a = x()`)],
    clean: [at("src/components/icons/Logos/{f}.tsx", `/** @deprecated Use y. */
function x() { return 1 }
export const a = x()`)],
  },

  // Group 2: ESLint plugins, through jsPlugins.
  {
    rule: "@tanstack/query(exhaustive-deps)",
    flagged: [at(data, `import { queryOptions } from "@tanstack/react-query"
export function paymentQuery(id: string) {
  return queryOptions({ queryKey: ["payment"], queryFn: () => get(id) })
}`)],
    clean: [at(data, `import { queryOptions } from "@tanstack/react-query"
export function paymentQuery(id: string) {
  return queryOptions({ queryKey: ["payment", id], queryFn: () => get(id) })
}`)],
  },
  {
    rule: "@tanstack/query(stable-query-client)",
    flagged: [at(layout, `import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
export default function Layout() {
  const queryClient = new QueryClient()
  return <QueryClientProvider client={queryClient} />
}`)],
    clean: [at(layout, `import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
const queryClient = new QueryClient()
export default function Layout() {
  return <QueryClientProvider client={queryClient} />
}`)],
  },
  {
    rule: "@tanstack/query(no-rest-destructuring)",
    flagged: [at(screen, `import { useQuery } from "@tanstack/react-query"
export function Screen() {
  const { data, ...rest } = useQuery(paymentQuery())
  return [data, rest].length
}`)],
    clean: [at(screen, `import { useQuery } from "@tanstack/react-query"
export function Screen() {
  const { data, isPending } = useQuery(paymentQuery())
  return [data, isPending].length
}`)],
  },
  {
    rule: "@tanstack/query(no-unstable-deps)",
    flagged: [at(screen, `import { useMutation } from "@tanstack/react-query"
import { useEffect } from "react"
export function Screen() {
  const save = useMutation({ mutationFn: send })
  useEffect(() => { save.reset() }, [save])
  return null
}`)],
    clean: [at(screen, `import { useMutation } from "@tanstack/react-query"
import { useEffect } from "react"
export function Screen() {
  const { reset } = useMutation({ mutationFn: send })
  useEffect(() => { reset() }, [reset])
  return null
}`)],
  },
  {
    rule: "@tanstack/query(infinite-query-property-order)",
    flagged: [at(data, `import { infiniteQueryOptions } from "@tanstack/react-query"
export function paymentsQuery() {
  return infiniteQueryOptions({
    queryKey: ["payments"],
    getNextPageParam: (last: Page) => last.nextCursor,
    queryFn: ({ pageParam }) => list(pageParam),
    initialPageParam: undefined as string | undefined,
  })
}`)],
    clean: [at(data, `import { infiniteQueryOptions } from "@tanstack/react-query"
export function paymentsQuery() {
  return infiniteQueryOptions({
    queryKey: ["payments"],
    queryFn: ({ pageParam }) => list(pageParam),
    getNextPageParam: (last: Page) => last.nextCursor,
    initialPageParam: undefined as string | undefined,
  })
}`)],
  },
  {
    rule: "@tanstack/query(mutation-property-order)",
    flagged: [at(data, `import { useMutation } from "@tanstack/react-query"
export function useToggle() {
  return useMutation({ mutationFn: toggle, onError: rollback, onMutate: optimistic })
}`)],
    clean: [at(data, `import { useMutation } from "@tanstack/react-query"
export function useToggle() {
  return useMutation({ mutationFn: toggle, onMutate: optimistic, onError: rollback })
}`)],
  },
  {
    rule: "@tanstack/query(prefer-query-options)",
    flagged: [at(data, `import { useQuery } from "@tanstack/react-query"
export function useGreeting() {
  return useQuery({ queryKey: ["hello"], queryFn: () => call(api.hello.$get()) })
}`)],
    clean: [at(data, `import { queryOptions, useQuery } from "@tanstack/react-query"
export function greetingQuery() {
  return queryOptions({ queryKey: ["hello"], queryFn: () => call(api.hello.$get()) })
}
export function useGreeting() {
  return useQuery(greetingQuery())
}`)],
  },
  {
    rule: "react-native(no-inline-styles)",
    flagged: [at(component, `import { View } from "react-native"
export function Thing() { return <View style={{ flex: 1 }} /> }`)],
    clean: [at(component, `import { StyleSheet, View } from "react-native"
export function Thing() { return <View style={styles.page} /> }
const styles = StyleSheet.create({ page: { flex: 1 } })`)],
  },
  {
    rule: "react-native(no-color-literals)",
    flagged: [at(component, `import { StyleSheet, View } from "react-native"
export function Thing() { return <View style={styles.page} /> }
const styles = StyleSheet.create({ page: { backgroundColor: "#ffffff" } })`)],
    clean: [at(component, `import { StyleSheet, View } from "react-native"
export function Thing() { return <View style={styles.page} /> }
const styles = StyleSheet.create({ page: { backgroundColor: colors.page } })`)],
  },
  {
    rule: "react-native(no-unused-styles)",
    flagged: [at(component, `import { StyleSheet, View } from "react-native"
export function Thing() { return <View style={styles.page} /> }
const styles = StyleSheet.create({ page: { flex: 1 }, card: { flex: 2 } })`)],
    clean: [at(component, `import { StyleSheet, View } from "react-native"
export function Thing() { return <View style={[styles.page, styles.card]} /> }
const styles = StyleSheet.create({ page: { flex: 1 }, card: { flex: 2 } })`)],
  },
  {
    rule: "drizzle(enforce-update-with-where)",
    flagged: [at(repo, `export async function rename(db: Db, name: string) {
  return span("{f}.repo.rename", { db, name }, async () => db.update(things).set({ name }))
}`)],
    clean: [at(repo, `export async function rename(db: Db, name: string) {
  return span("{f}.repo.rename", { db, name }, async () => db.update(things).set({ name }).where(eq(things.name, name)))
}`)],
  },
  {
    rule: "drizzle(enforce-delete-with-where)",
    flagged: [at(repo, `export async function remove(db: Db, id: number) {
  return span("{f}.repo.remove", { db, id }, async () => db.delete(things))
}`)],
    clean: [at(repo, `export async function remove(db: Db, id: number) {
  return span("{f}.repo.remove", { db, id }, async () => db.delete(things).where(eq(things.id, id)))
}`)],
  },
  {
    rule: "regexp(no-super-linear-backtracking)",
    flagged: [at(lib, `export const isCode = (text: string) => /^(a+)+b$/.test(text)`)],
    clean: [at(lib, `export const isCode = (text: string) => /^a+b$/.test(text)`)],
  },

  // Group 3: the nstack rules (plugin.js).
  {
    rule: "nstack(transaction-writes)",
    flagged: [at(service, `import { deposit, withdraw } from "./repo"
export async function move(db: Db, from: number, to: number) {
  return span("{f}.service.move", { db, from, to }, async () => {
    await withdraw(db, from)
    await deposit(db, to)
  })
}`, { "repo.ts": accountsRepo })],
    clean: [
      at(service, `import { deposit, withdraw } from "./repo"
export async function move(db: Db, from: number, to: number) {
  return span("{f}.service.move", { db, from, to }, async () =>
    db.transaction(async (tx) => {
      await withdraw(tx, from)
      await deposit(tx, to)
    }),
  )
}`, { "repo.ts": accountsRepo }),
      // A read and one write: one write needs no transaction.
      at(service, `import { balance, deposit } from "./repo"
export async function top(db: Db, id: number) {
  return span("{f}.service.top", { db, id }, async () => {
    await balance(db, id)
    await deposit(db, id)
  })
}`, { "repo.ts": accountsRepo }),
    ],
  },
  {
    rule: "nstack(no-db-in-transaction)",
    flagged: [at(service, `import * as repo from "./repo"
export async function move(db: Db, from: number, to: number) {
  return span("{f}.service.move", { db, from, to }, async () =>
    db.transaction(async (tx) => {
      await repo.withdraw(tx, from)
      await repo.deposit(db, to)
    }),
  )
}`, { "repo.ts": accountsRepo })],
    clean: [at(service, `import * as repo from "./repo"
export async function move(db: Db, from: number, to: number) {
  return span("{f}.service.move", { db, from, to }, async () =>
    db.transaction(async (tx) => {
      await repo.withdraw(tx, from)
      await repo.deposit(tx, to)
    }),
  )
}`, { "repo.ts": accountsRepo })],
  },
  {
    rule: "nstack(no-query-per-row)",
    flagged: [
      at(service, `import { balance } from "./repo"
export async function all(db: Db, ids: number[]) {
  return span("{f}.service.all", { db, ids }, async () => Promise.all(ids.map((id) => balance(db, id))))
}`, { "repo.ts": accountsRepo }),
      at(repo, `export async function many(db: Db, ids: number[]) {
  return span("{f}.repo.many", { db, ids }, async () => Promise.all(ids.map(async (id) => await db.select().from(things).where(eq(things.id, id)))))
}`),
    ],
    clean: [
      at(service, `import { balances } from "./repo"
export async function all(db: Db, ids: number[]) {
  return span("{f}.service.all", { db, ids }, async () => (await balances(db, ids)).map((row) => row.amount))
}`, { "repo.ts": accountsRepo }),
      at(repo, `export async function many(db: Db, ids: number[]) {
  return span("{f}.repo.many", { db, ids }, async () => db.select().from(things).where(inArray(things.id, ids.map((id) => id))))
}`),
    ],
  },
  {
    rule: "nstack(no-offset)",
    flagged: [at(repo, `export async function page(db: Db, page: number) {
  return span("{f}.repo.page", { db, page }, async () => db.select().from(things).orderBy(desc(things.id)).limit(21).offset(page * 20))
}`)],
    clean: [at(repo, `export async function page(db: Db, cursor: number) {
  return span("{f}.repo.page", { db, cursor }, async () => db.select().from(things).where(lt(things.id, cursor)).orderBy(desc(things.id)).limit(21))
}`)],
  },
  {
    rule: "nstack(no-format-regex)",
    flagged: [
      at(input, `import { z } from "zod"\nexport const signUp = z.object({ email: z.string().trim().regex(/^[^@]+@[^@]+\\.[a-z]+$/) })`),
      at(input, `import { z } from "zod"\nexport const call = z.object({ phone: z.string().regex(/^\\+[1-9]\\d{1,14}$/) })`),
      at(input, `import { z } from "zod"\nexport const day = z.object({ on: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/) })`),
    ],
    clean: [
      at(input, `import { z } from "zod"\nexport const signUp = z.object({ email: z.email() })`),
      // A format that Zod does not have: the regex is the check.
      at(input, `import { z } from "zod"\nexport const car = z.object({ plate: z.string().regex(/^K[A-Z]{2} \\d{3}[A-Z]$/) })`),
    ],
  },
  {
    rule: "nstack(no-raw-sql-input)",
    flagged: [at(repo, `export async function find(db: Db, name: string) {
  return span("{f}.repo.find", { db, name }, async () => db.execute(sql.raw(\`select * from things where name = '\${name}'\`)))
}`)],
    clean: [at(repo, `export async function find(db: Db, name: string) {
  return span("{f}.repo.find", { db, name }, async () => db.execute(sql\`select * from things where name = \${name} and at < \${sql.raw("now()")}\`))
}`)],
  },
  {
    rule: "nstack(theme-values)",
    flagged: [at(component, `import { StyleSheet, View } from "react-native"
export function Thing() { return <View style={styles.card} /> }
const styles = StyleSheet.create({ card: { flex: 1, padding: 12, borderRadius: 8, backgroundColor: "#ffffff" } })`)],
    clean: [
      at(component, `import { StyleSheet, View } from "react-native"
export function Thing() { return <View style={styles.card} /> }
const styles = StyleSheet.create({ card: { flex: 1, padding: space.md, borderRadius: radius.md, backgroundColor: colors.page } })`),
      // src/theme.ts holds the values.
      at("src/theme.ts", `import { StyleSheet } from "react-native"
export const type = StyleSheet.create({ title: { fontSize: 24, color: "#111111" } })`),
    ],
  },
  {
    rule: "nstack(returned-invalidation)",
    flagged: [at(data, `import { useMutation, useQueryClient } from "@tanstack/react-query"
export function useAdd() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: add,
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["{f}"] }) },
  })
}`)],
    clean: [at(data, `import { useMutation, useQueryClient } from "@tanstack/react-query"
export function useAdd() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: add,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["{f}"] }),
  })
}`)],
  },
  {
    rule: "nstack(cancel-before-optimistic)",
    flagged: [at(data, `import { useMutation, useQueryClient } from "@tanstack/react-query"
export function useToggle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: toggle,
    onMutate: async (task: Task) => {
      const before = queryClient.getQueryData(["{f}"])
      queryClient.setQueryData(["{f}"], task)
      return { before }
    },
  })
}`)],
    clean: [at(data, `import { useMutation, useQueryClient } from "@tanstack/react-query"
export function useToggle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: toggle,
    onMutate: async (task: Task) => {
      await queryClient.cancelQueries({ queryKey: ["{f}"] })
      const before = queryClient.getQueryData(["{f}"])
      queryClient.setQueryData(["{f}"], task)
      return { before }
    },
  })
}`)],
  },
  {
    rule: "nstack(guarded-load-more)",
    flagged: [
      at(screen, `export function Screen() {
  const list = usePayments()
  return <FlashList data={list.items} keyExtractor={(p) => p.id} renderItem={row} onEndReached={() => void list.fetchNextPage()} />
}`),
      at(screen, `export function Screen() {
  const list = usePayments()
  return <FlashList data={list.items} keyExtractor={(p) => p.id} renderItem={row} onEndReached={() => { if (list.hasNextPage) void list.fetchNextPage() }} />
}`),
    ],
    clean: [at(screen, `export function Screen() {
  const list = usePayments()
  return <FlashList data={list.items} keyExtractor={(p) => p.id} renderItem={row} onEndReached={() => { if (list.hasNextPage && !list.isFetching) void list.fetchNextPage() }} />
}`)],
  },
  {
    rule: "nstack(flashlist-props)",
    flagged: [
      at(screen, `export function Screen() { return <FlashList data={items} renderItem={row} /> }`),
      at(screen, `export function Screen() { return <FlashList data={items} keyExtractor={(p) => p.id} renderItem={row} estimatedItemSize={64} /> }`),
    ],
    clean: [at(screen, `export function Screen() { return <FlashList data={items} keyExtractor={(p) => p.id} renderItem={row} /> }`)],
  },
  {
    rule: "nstack(no-double-submit)",
    flagged: [
      at(screen, `export function Screen() {
  const add = useAdd()
  return <Pressable role="button" onPress={() => add.mutate(note)}><Text>Save</Text></Pressable>
}`),
      at(screen, `export function Screen() {
  const add = useAdd()
  const submit = () => { add.mutate(note) }
  return <Pressable role="button" onPress={submit}><Text>Save</Text></Pressable>
}`),
    ],
    clean: [at(screen, `export function Screen() {
  const add = useAdd()
  return <Pressable role="button" disabled={add.isPending} onPress={() => add.mutate(note)}><Text>Save</Text></Pressable>
}`)],
  },
  {
    rule: "nstack(pressable-role)",
    flagged: [at(screen, `export function Screen() { return <Pressable onPress={go}><Text>Open</Text></Pressable> }`)],
    clean: [at(screen, `export function Screen() { return <Pressable role="button" onPress={go}><Text>Open</Text></Pressable> }`)],
  },
  {
    rule: "nstack(animate-transforms)",
    flagged: [
      at(component, `import { useAnimatedStyle, useSharedValue } from "react-native-reanimated"
export function useGrow() {
  const size = useSharedValue(1)
  return useAnimatedStyle(() => ({ width: size.value * 100 }))
}`),
      at(component, `import Animated from "react-native-reanimated"
export function Chip({ open }: { open: boolean }) {
  return <Animated.View style={[styles.chip, { height: open ? space.xl : space.md, transitionProperty: "height", transitionDuration: 150 }]} />
}`),
    ],
    clean: [
      at(component, `import { useAnimatedStyle, useSharedValue } from "react-native-reanimated"
export function useGrow() {
  const size = useSharedValue(1)
  return useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }))
}`),
      at(component, `import Animated from "react-native-reanimated"
export function Chip({ open }: { open: boolean }) {
  return <Animated.View style={[styles.chip, { backgroundColor: open ? colors.navy : colors.page, transitionProperty: "backgroundColor", transitionDuration: 150 }]} />
}`),
    ],
  },
  {
    rule: "nstack(no-shared-value-in-render)",
    flagged: [at(component, `import { Text } from "react-native"
import { useSharedValue } from "react-native-reanimated"
export function Count() {
  const count = useSharedValue(0)
  return <Text onPress={() => { count.value += 1 }}>{count.value}</Text>
}`)],
    clean: [at(component, `import { Text } from "react-native"
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated"
export function Count() {
  const count = useSharedValue(0)
  const style = useAnimatedStyle(() => ({ opacity: count.value }))
  return <Animated.View style={style}><Text onPress={() => { count.value += 1 }}>count</Text></Animated.View>
}`)],
  },
  {
    rule: "nstack(static-animation-builder)",
    flagged: [at(component, `import Animated, { FadeIn } from "react-native-reanimated"
export function Row() { return <Animated.View entering={FadeIn.duration(150)} /> }`)],
    clean: [at(component, `import Animated, { FadeIn } from "react-native-reanimated"
const enter = FadeIn.duration(150)
export function Row() { return <Animated.View entering={enter} /> }`)],
  },
  {
    rule: "nstack(sheet-options)",
    flagged: [
      at(layout, `export default function Layout() {
  return <Stack><Stack.Screen name="new" options={{ presentation: "formSheet", headerTitle: "New", sheetAllowedDetents: [0.5, 1] }} /></Stack>
}`),
      at(layout, `export default function Layout() {
  return <Stack><Stack.Screen name="new" options={{ presentation: "formSheet", sheetAllowedDetents: [1, 0.5] }} /></Stack>
}`),
      at(layout, `export default function Layout() {
  return <Stack><Stack.Screen name="new" options={{ presentation: "formSheet", sheetAllowedDetents: [0.25, 0.5, 0.75, 1] }} /></Stack>
}`),
    ],
    clean: [at(layout, `export default function Layout() {
  return <Stack><Stack.Screen name="new" options={{ presentation: "formSheet", headerShown: false, sheetAllowedDetents: [0.5, 1] }} /></Stack>
}`)],
  },
  {
    rule: "nstack(checked-agent)",
    flagged: [at("src/server/{f}/index.ts", `export const app = new Hono().use("/agents/*", agentsMiddleware({ options: { onBeforeConnect } }))`)],
    clean: [at("src/server/{f}/index.ts", `export const app = new Hono().use("/agents/*", agentsMiddleware({ options: { onBeforeConnect, onBeforeRequest } }))`)],
  },
  {
    rule: "nstack(stop-when)",
    flagged: [at(agent, `export function reply(messages: Message[]) {
  return streamText({ model, system, messages: pruneMessages({ messages, toolCalls: "before-last-2-messages" }), tools })
}`)],
    clean: [at(agent, `export function reply(messages: Message[]) {
  return streamText({ model, system, messages: pruneMessages({ messages, toolCalls: "before-last-2-messages" }), tools, stopWhen: isStepCount(5) })
}`)],
  },
  {
    rule: "nstack(pruned-history)",
    flagged: [
      at(agent, `export async function reply(messages: Message[]) {
  return streamText({ model, system, messages: await convertToModelMessages(messages), tools, stopWhen: isStepCount(5) })
}`),
      at(agent, `export async function reply(messages: Message[]) {
  const recent = messages.slice(-10)
  return streamText({ model, system, messages: pruneMessages({ messages: await convertToModelMessages(recent) }), tools, stopWhen: isStepCount(5) })
}`),
    ],
    clean: [at(agent, `export async function reply(messages: Message[]) {
  return streamText({ model, system, messages: pruneMessages({ messages: await convertToModelMessages(messages), toolCalls: "before-last-2-messages" }), tools, stopWhen: isStepCount(5) })
}`)],
  },
  {
    rule: "nstack(agent-host)",
    flagged: [at(screen, `export function Screen({ chatId }: { chatId: string }) {
  const agent = useAgent({ agent: "chat-agent", name: chatId })
  return useAgentChat({ agent })
}`)],
    clean: [at(screen, `export function Screen({ chatId }: { chatId: string }) {
  const agent = useAgent({ agent: "chat-agent", name: chatId, host })
  return useAgentChat({ agent })
}`)],
  },
]

// One project that holds every sample, linted once, as an app lints itself.
let project
let byFile

async function linkPackages(target) {
  const modules = join(target, "node_modules")
  await mkdir(join(modules, "@njungching"), { recursive: true })
  for (const name of await readdir(join(here, "node_modules"))) {
    await symlink(join(here, "node_modules", name), join(modules, name))
  }
  await symlink(here, join(modules, "@njungching", "oxlint-config"))
}

beforeAll(async () => {
  project = await mkdtemp(join(tmpdir(), "oxlint-mobile-"))
  await linkPackages(project)
  await writeFile(
    join(project, "oxlint.config.ts"),
    `import { defineConfig } from "oxlint"
import mobile from "@njungching/oxlint-config/mobile"
export default defineConfig({ extends: [mobile], options: { typeAware: true } })
`,
  )
  await writeFile(
    join(project, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: { strict: true, jsx: "react-jsx", module: "esnext", moduleResolution: "bundler", target: "esnext", noEmit: true },
      include: ["src"],
    }),
  )
  let n = 0
  for (const c of CASES) {
    for (const kind of ["flagged", "clean"]) {
      for (const sample of c[kind]) {
        const id = `s${n++}`
        sample.file = sample.path.replaceAll("{f}", id)
        const folder = join(project, dirname(sample.file))
        await mkdir(folder, { recursive: true })
        await writeFile(join(project, sample.file), sample.code.replaceAll("{f}", id))
        for (const [name, code] of Object.entries(sample.siblings)) await writeFile(join(folder, name), code)
      }
    }
  }
  const run = promisify(execFile)
  const oxlint = join(here, "node_modules", ".bin", "oxlint")
  // oxlint exits with 1 when it reports an error: the report is still on stdout.
  const { stdout } = await run(oxlint, ["--format", "json", "src"], { cwd: project, maxBuffer: 64 * 1024 * 1024 }).catch((e) => e)
  byFile = new Map()
  for (const d of JSON.parse(stdout).diagnostics) {
    byFile.set(d.filename, [...(byFile.get(d.filename) ?? []), d])
  }
}, 120_000)

afterAll(async () => {
  if (project) await rm(project, { recursive: true, force: true })
})

const hits = (sample, c) =>
  (byFile.get(sample.file) ?? []).filter((d) => d.code === c.rule && (!c.message || d.message.includes(c.message)))

describe("the mobile config, on oxlint", () => {
  // A sample that does not parse gets no rule at all, so a clean sample would pass for nothing.
  it("parses each sample", () => {
    const parseErrors = [...byFile.values()].flat().filter((d) => !d.code)
    expect(parseErrors.map((d) => `${d.filename}: ${d.message}`)).toEqual([])
  })
  for (const c of CASES) {
    const label = c.name ? `${c.rule}: ${c.name}` : c.rule
    c.flagged.forEach((sample, i) => {
      it(`${label} flags sample ${i + 1}`, () => {
        expect(hits(sample, c), JSON.stringify(byFile.get(sample.file) ?? [], null, 1)).not.toHaveLength(0)
      })
    })
    c.clean.forEach((sample, i) => {
      it(`${label} lets clean sample ${i + 1} pass`, () => {
        expect(hits(sample, c).map((d) => d.message)).toEqual([])
      })
    })
  }
})

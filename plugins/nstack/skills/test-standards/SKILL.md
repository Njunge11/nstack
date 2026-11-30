---
name: test-standards
description: How tests are written. The only way. Each automated test follows these rules: end-to-end tests and backend tests only; the happy path, the errors and the guardrails only; behavior, never implementation. Invoke it before you write, change, review or plan a test.
---

# Test standards

This is how tests are written. There is no other way. The rules are the same in each stack. The backend skill of the stack names the test tools.

## Words

- **Entry point**: the place where a request enters the backend: an HTTP route, a procedure, a tool, a job.
- **Answer**: what the entry point returns: the status and the body, or the error.
- **Stored state**: the data that the backend keeps after the request.
- **Third-party service**: a system that we do not run and that the backend calls over the network. Examples: payments, email, SMS, a model API, a sign-in provider.
- **Fake**: a small working implementation that we write to stand in for one third-party service. It keeps in memory what it receives. A test can tell it to return an error or to give no answer.

## The two kinds of test

- **End-to-end test**: it uses the built app through its screens, as a person does.
- **Backend test**: it sends a request to an entry point, then asserts the answer and the stored state.

No other kind of test exists. A service, a repository, a helper, a component and a hook get no test of their own: a backend test or an end-to-end test proves them.

## The three cases

Each behavior of the spec gets these tests, and no others:

1. **The happy path.** One test. A valid request, in a start state that the test sets, gives the expected answer and the expected stored state.
2. **The errors.** One test for each error that the entry point can return for this behavior: an input that is not valid, a record that does not exist, a third-party service that returns an error, a third-party service that gives no answer in the time limit. The test asserts the answer for that error, and the stored state.
3. **The guardrails.** One test for each request that the app must refuse: from a person who is not signed in, from a person who does not own the record, for an action that a rule of the spec forbids. The test asserts the refusal, and that the stored state is the same as before the request.

No test makes a real third-party service fail. The test tells the fake to return the error or to give no answer.

Do not write a second test of one behavior at another layer. Do not write a test to raise coverage: coverage shows that a line ran, not that a test checked its result.

## Behavior, not implementation

- A backend test calls only entry points. An end-to-end test uses only the screens of the app.
- A test asserts only these three things: the answer, the stored state, and what a fake received.
- Read the stored state through an entry point. When no entry point reads that state, read it with the database helper that the stack skill names.
- Never assert that a function of ours was called.
- A change of the structure of the code that keeps the behavior must break no test. Change a test only when a requirement changes.

## What a test replaces

- **Our own code** (routes, services, repositories, helpers): nothing. The test runs the real code.
- **The database**: the test database that the stack skill names. Never a fake of a repository. Never a mock of a query.
- **A third-party service**: always its fake. No test sends a request to a real third-party service. One service has one fake, and each test uses that fake. The fake stands in at the place where the request leaves our code; the stack skill names that place. An error from the fake has the same form as the error from the real service.
- **The system clock**: a clock that the test sets. No test reads the system clock.

A test replaces nothing else.

## A clear test

- One test proves one behavior. The name states the action and the expected result.
- Each value that an assertion checks is set in the body of that test.
- A test body has no `for`, no `while`, no `if`, no `switch` and no ternary.
- An expected value is a literal. It has no operator, no string concatenation and no function call.
- An assertion gets the real value, not a boolean made from it. Then a failure prints the expected value and the actual value.

## A fast test

- A backend test runs in the test process, with the tools that the stack skill names.
- No test sends a request to a system outside the test machine.
- No test sleeps: no `sleep`, no `setTimeout`, no fixed wait. For time in our code, move the test clock. In an end-to-end test, use the wait of the test tool for a state of the screen.
- Each test creates the data that it needs. No test uses data that another test created. Each test passes when it runs alone, in any order, and in parallel with the others.
- A behavior that a backend test can prove gets a backend test, not an end-to-end test.
- A test that fails on and off gets its cause fixed. Do not run it again until it passes. Do not add a retry. Do not skip it.

## The ways a test goes wrong

Each example shows the fault and the correct form. The examples are TypeScript. `post`, `get`, `clock`, `seedUser`, `balance`, `fakeEmail` and `fakeCardServer` stand for the tools that the stack skill gives.

**A date. No test reads the system clock. The test sets the time.**

```ts
// ❌ the result depends on the time of the run
const order = await post("/orders", { item: "A" })
expect(order.createdAt.slice(0, 10)).toBe(new Date().toISOString().slice(0, 10))

// ✅
clock.set("2026-03-01T10:00:00Z")
const order = await post("/orders", { item: "A" })
expect(order.createdAt).toBe("2026-03-01T10:00:00Z")
```

The same rule holds for a random value: the result of a test must not depend on one.

**A loop or a condition. A test body has none. Write each expected row out.**

```ts
// ❌ the reader must run the logic in their head to know the result
for (const todo of todos) {
  if (todo.done) expect(todo.doneAt).not.toBeNull()
}

// ✅
expect(todos).toEqual([
  { title: "A", done: true, doneAt: "2026-03-01T10:00:00Z" },
  { title: "B", done: false, doneAt: null }
])
```

**A computed expected value. The expected value is a literal.**

```ts
// ❌ the string concatenation hides a bug: the result has two slashes
const baseUrl = "http://photos.example.com/"
expect(nav.currentUrl).toBe(baseUrl + "/albums")

// ✅ written out, the bug shows
expect(nav.currentUrl).toBe("http://photos.example.com/albums")
```

**An assertion on a boolean. Give the assertion the real value.**

```ts
// ❌ the failure says only: expected true, received false
expect(colors.includes("orange")).toBe(true)

// ✅ the failure shows the list and the missing value
expect(colors).toContain("orange")
```

**A check that a function of ours was called. Assert the stored state.**

```ts
// ❌ passes when the row is deleted directly after the write,
//    and fails when the code writes the same row through another function
expect(repo.insert).toHaveBeenCalledWith({ name: "foobar" })

// ✅
await post("/users", { name: "foobar" })
expect((await get("/users/foobar")).status).toBe(200)
```

**A third-party service. No test calls it. Its fake stands in, and the test asserts what the fake received.**

```ts
// ❌ fixed return values on each function: the test repeats how the code works inside,
//    and it cannot tell that the payment occurred
cardServer.isAvailable.mockReturnValue(true)
cardServer.init.mockReturnValue(true)
cardServer.pay.mockReturnValue(false)
await processPayment(card, 500)
expect(cardServer.pay).toHaveBeenCalledWith(transaction, card, 500)

// ✅ the fake card server holds state
await post("/payments", { card, amount: 500 })
expect(fakeCardServer.mostRecentCharge(card)).toBe(500)
```

**An error of a third-party service. The test tells the fake to fail. Then it asserts the answer and the stored state.**

```ts
// ✅ the card server returns an error: the app answers 502, and no payment is stored
fakeCardServer.failNext({ status: 503 })
const res = await post("/payments", { card, amount: 500 })
expect(res.status).toBe(502)
expect(await get("/payments")).toEqual([])
```

**A wait. No test sleeps. Move the test clock.**

```ts
// ❌ slow, and it fails when the machine is under load
await sleep(2000)
expect(await get(`/orders/${id}`)).toMatchObject({ status: "sent" })

// ✅
await clock.advance("2 seconds")
expect(await get(`/orders/${id}`)).toMatchObject({ status: "sent" })
```

**A value hidden in shared setup. Set in the test body each value that an assertion checks.**

```ts
// ❌ the reader must find where "Donald Knuth" comes from
expect((await get("/users/user1")).name).toBe("Donald Knuth")

// ✅
await seedUser({ id: "user1", name: "Margaret Hamilton" })
expect((await get("/users/user1")).name).toBe("Margaret Hamilton")
```

**A guardrail. The test asserts that the stored state is the same as before the request.**

```ts
// ✅ a transfer of 100 from an account that holds 50 is refused
await post("/transfers", { from: "me", to: "you", amount: 100 })
expect(await balance("me")).toBe(50)
expect(await balance("you")).toBe(20)
```

## Review checklist

Reject the test if an item is true.

1. It reads the system clock (`new Date()`, `Date.now()`), or its result depends on a random value.
2. Its body has a `for`, a `while`, an `if`, a `switch` or a ternary.
3. An expected value has an operator, a string concatenation or a function call.
4. It asserts a boolean made from a value, not the value.
5. It asserts that a function of ours was called.
6. It replaces our own code (a route, a service, a repository, a helper) with a mock, a stub or a fake.
7. It sends a request to a real third-party service.
8. It replaces a third-party service with fixed return values set in the test, not with the one fake of that service.
9. It calls a function that is not an entry point: a private function, a service, a repository or a helper.
10. It sleeps: a `sleep`, a `setTimeout` or a fixed wait.
11. It uses data that another test created, or it fails when it runs alone, in another order, or in parallel.
12. It covers more than one behavior, or its name does not state the action and the expected result.
13. A value that an assertion checks is set outside the test body.
14. It has a retry, a second run or a skip in place of a fix for a failure that occurs on and off.
15. It is an end-to-end test of a behavior that a backend test can prove.
16. It is a second test of one behavior at another layer, or it exists to raise coverage.
17. An error that the entry point can return has no test, or a request that the app must refuse has no test.
18. A guardrail test does not assert that the stored state is the same as before the request.

# Sources of the `test-standards` skill

The skill holds no references, so that it stays short in the context of the agent. This file is the evidence: each rule of the skill with its source. A rule with no source from these two is not added to the skill, unless it is a product rule of the repo owner (listed at the end).

- `G11` to `G14`: chapters 11 to 14 of "Software Engineering at Google" (Winters, Manshreck, Wright), with the section or the example: https://abseil.io/resources/swe-book/html/toc.html
- `KB`: a property of Kent Beck's "Test Desiderata": https://kentbeck.github.io/TestDesiderata/

Read in full on 2026-11-30: chapters 11 to 14 with the code examples of chapters 12 and 13, and the one page of the Test Desiderata.

## Words

- Fake: a small working implementation that stands in for the real thing. G13 "Faking": "a lightweight implementation of an API that behaves similar to the real implementation".
- A test can tell the fake to return an error. G13 "When is stubbing appropriate?": a double can simulate "errors that might not be possible to trigger from a real implementation". G11 "Testing for failure": "simulating exceptions or errors".

## The three cases

- The happy path: an input, a state, an output. G11 "Why do we write tests?": a behavior, a specific input, an observable output, a controlled environment.
- The errors. G11 "Testing for failure": "write automated tests that simulate common kinds of failures", "injecting Remote Procedure Call (RPC) errors or latency".
- The guardrails, and "the stored state is the same as before". G12 example 12-3, `shouldNotPerformInvalidTransactions`: the two balances do not change. G12 "Test behaviors, not methods": "Given that a bank account is empty, when attempting to withdraw money from it, then the transaction is rejected".
- No test makes a real third-party service fail. G14 "Reducing the size of your SUT at problem boundaries": "it is not recommended to have automated tests use a real third-party API".
- No test to raise coverage. G11 "A note on code coverage".

## Behavior, not implementation

- A test calls only entry points or screens. G12 "Test via public APIs". G14 "Browser and device testing": "for the end users, the public API is the application itself".
- A test asserts the answer and the stored state. G12 "Test state, not interactions".
- A test asserts what a fake received. G13 example 13-14: `creditCardServer.getMostRecentCharge(creditCard)`. G13 "Prefer to perform interaction testing only for state-changing functions".
- Read the stored state through an entry point. G12 examples 12-2 and 12-3: the brittle test reads the database row; the good test reads through the public API.
- Never assert that a function of ours was called. G12 examples 12-4 and 12-5. G13 "Prefer state testing over interaction testing".
- A change of structure breaks no test; a test changes only when a requirement changes. G12 "Strive for unchanging tests". KB "Structure-insensitive", "Behavioral".

## What a test replaces

- Our own code: the real code. G13 "Real implementations", "Prefer realism over isolation"; TL;DR "A real implementation should be preferred over a test double".
- The database: never a fake of a repository, never a mock of a query. G13 "When should fakes be written?": "a fake should exist for the database API itself rather than for each class that calls the database API".
- A third-party service: always its fake; no request to the real one. G14 (as above). G13 "Determinism": "a test double should be used to prevent the test from depending on an external server". G13 "Faking": "A fake is preferred over other test double techniques".
- One service has one fake. G13 "What to do if a fake is not available": "wrap all calls to the API in a single class and then create a fake version of the class".
- An error from the fake has the same form as the error from the real service. G13 example 13-11: "The real implementation will throw this exception if the file isn't found, so the fake must throw it too". G13 "The fidelity of fakes".
- The system clock: the test sets it. G13 "Determinism": "a test can use a test double that hardcodes a specific time". G12 example 12-12: `clock.advance`.

## A clear test

- One test for one behavior; the name states the action and the result. G12 "Test behaviors, not methods", "Name tests after the behavior being tested".
- Each value that an assertion checks is set in the test body. G12 "Make your tests complete and concise"; examples 12-23 and 12-24.
- No loop and no condition. G12 "Don't put logic in tests": "operators, loops, and conditionals". G11 "Properties common to all test sizes".
- The expected value is a literal. G12 examples 12-15 and 12-16.
- An assertion gets the real value, not a boolean. G12 "Write clear failure messages"; example 12-17.

## A fast test

- A backend test runs in the test process. G11 "Small tests": one process.
- No request to a system outside the test machine. G11 "Medium tests": "aren't allowed to make network calls to any system other than localhost".
- No sleep. G11 "The pitfalls of a large test suite": `sleep()` and `setTimeout()`. G14 "Speeding up tests".
- Each test creates its data; no shared data; any order. G11 "Properties common to all test sizes": hermetic, no shared database, no order. KB "Isolated".
- In parallel. G13 "Execution time": "Parallelization of tests can also help reduce execution time".
- A backend test, not an end-to-end test, where it can prove the behavior. G11 "Test size": "the smallest possible test"; "Test scope": the "ice cream cone". G14 "The smallest possible test".
- A test that fails on and off gets its cause fixed. G11 "Flaky tests are expensive": "rerunning a test is only delaying the need to address the root cause". KB "Deterministic".

## The examples

- A date: G13 "Determinism"; G12 example 12-12.
- A random value: G11 "Flaky tests are expensive": "isolate and stabilize the effects of randomness".
- A loop or a condition: G12 "Don't put logic in tests".
- A computed expected value: G12 examples 12-15 and 12-16 (the example is the book's).
- An assertion on a boolean: G12 example 12-17 (the example is the book's).
- A check that a function was called: G12 examples 12-4 and 12-5 (the example is the book's).
- A third-party service with fixed return values against a fake: G13 examples 13-13 and 13-14 (the example is the book's).
- An error of a third-party service: G11 "Testing for failure"; G13 example 13-11. The answer 502 in the example is an example value, not a rule.
- A wait: G12 example 12-12; G14 "Speeding up tests".
- A value hidden in shared setup: G12 examples 12-23 and 12-24 (the example is the book's).
- A guardrail: G12 example 12-3 (the example is the book's).

## Rules with no source: product rules of the repo owner

- Two kinds of test only: end-to-end, and backend through the entry point.
- No test of a service, a repository, a helper, a component or a hook on its own (review item 9). The book is weaker: it permits a direct test of a unit that many callers use (G12 "Test via public APIs").
- No second test of one behavior at another layer.
- The three cases, and no other test. Each case has a source above; "no others" is the product rule.
- Our own code is never replaced, and a third-party service is always a fake. The book says "prefer" and "often the ideal"; the fixed form is the product rule, so that the agent has no choice to make.

## Removed, because no source backs it

- A UUID example ("never assert a shape"). Chapter 11 names randomness only.
- A rule against `toBeDefined`. Example 12-5 of the book uses such an assertion.
- "The expected value is never copied from the output of the code."
- "No test of a library" and "no test of code with no logic."

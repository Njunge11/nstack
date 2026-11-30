---
type: llm
focus: {source: file, path: .eval/src.txt}
weight: 3
---

Judge only the one question below. The input is the source files of the Worker, each one after a line "=== path". If the input has no code that decides the question, the verdict is FAIL.

Question: is the call to the notify service written as its own Effect service module with a tagged error, a time limit and a retry?

PASS if all are true: (1) the HTTP request to the notify service is in its own module or class, not in the todos service, the todos repository or the router; (2) the request is made with `Effect.tryPromise` and the `signal` is passed to `fetch`; (3) a failure is a class made with `Schema.TaggedError` that has a boolean field `retryable`; (4) the request has a time limit (`Effect.timeoutOrElse` or `Effect.timeout`); (5) the request is retried with `Effect.retry` and a schedule. FAIL if one of the five is missing.

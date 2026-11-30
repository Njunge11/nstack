import { Config, Context, Effect, Layer, Redacted, Schedule, Schema } from "effect"

// An outside call. Its fault is a typed error that keeps the cause.
export class NotifyError extends Schema.TaggedError<NotifyError>()("NotifyError", {
  status: Schema.Int, // 0: no answer (network fault or timeout)
  retryable: Schema.Boolean,
  cause: Schema.optional(Schema.Defect())
}) {}

// A test gives a fake `fetch`. The default is the real one.
const Fetch = Context.Reference<typeof globalThis.fetch>("app/notify/Fetch", {
  defaultValue: () => globalThis.fetch
})

// Exponential, a cap, jitter, 3 retries at most, and only for a retryable error.
const retrySchedule = Schedule.min([
  Schedule.exponential("200 millis"),
  Schedule.spaced("5 seconds")
]).pipe(
  Schedule.jittered,
  Schedule.upTo({ times: 3 }),
  Schedule.setInputType<NotifyError>(),
  Schedule.while(({ input }) => input.retryable)
)

export class Notifier extends Context.Service<Notifier, {
  todosCreated(count: number): Effect.Effect<void, NotifyError>
}>()("app/notify/Notifier") {
  static readonly layer = Layer.effect(
    Notifier,
    Effect.gen(function*() {
      // Settings are read one time, when the layer is built. A missing one fails here.
      const url = yield* Config.String("NOTIFY_URL")
      const token = yield* Config.Redacted("NOTIFY_TOKEN")
      const fetch = yield* Fetch

      const post = Effect.fn("Notifier.post")(function*(count: number) {
        const response = yield* Effect.tryPromise({
          try: (signal) =>
            fetch(url, {
              method: "POST",
              signal,
              headers: { authorization: `Bearer ${Redacted.value(token)}`, "content-type": "application/json" },
              body: JSON.stringify({ count })
            }),
          catch: (cause) => new NotifyError({ status: 0, retryable: true, cause })
        })
        if (!response.ok) {
          return yield* new NotifyError({ status: response.status, retryable: response.status >= 500 })
        }
      })

      const todosCreated = Effect.fn("Notifier.todosCreated")(function*(count: number) {
        yield* post(count).pipe(
          // Each try has its own time limit. A timeout interrupts the request.
          Effect.timeoutOrElse({
            duration: "2 seconds",
            orElse: () => Effect.fail(new NotifyError({ status: 0, retryable: true }))
          }),
          Effect.retry(retrySchedule)
        )
      })

      return Notifier.of({ todosCreated })
    })
  )
}

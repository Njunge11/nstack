import { Config, Context, Effect, Layer, Schedule, Schema } from "effect"

// The push service of Expo. Its fault is a typed error that keeps the cause.
export class ExpoPushError extends Schema.TaggedError<ExpoPushError>()("ExpoPushError", {
  status: Schema.Int, // 0: no answer (network fault or timeout)
  retryable: Schema.Boolean,
  cause: Schema.optional(Schema.Defect())
}) {}

export type PushMessage = { readonly title: string; readonly body: string; readonly data: Record<string, string> }

const headers = { accept: "application/json", "content-type": "application/json" }

const retrySchedule = Schedule.min([
  Schedule.exponential("200 millis"),
  Schedule.spaced("5 seconds")
]).pipe(
  Schedule.jittered,
  Schedule.upTo({ times: 3 }),
  Schedule.setInputType<ExpoPushError>(),
  Schedule.while(({ input }) => input.retryable)
)

const toMessages = (tokens: ReadonlyArray<string>, message: PushMessage) =>
  tokens.map((to) => ({ to, sound: "default", ...message }))

export class ExpoPush extends Context.Service<ExpoPush, {
  /** One request for all the devices. */
  send(tokens: ReadonlyArray<string>, message: PushMessage): Effect.Effect<void, ExpoPushError>
}>()("app/push/ExpoPush") {
  static readonly layer = Layer.effect(
    ExpoPush,
    Effect.gen(function*() {
      const url = yield* Config.String("EXPO_PUSH_URL")

      const post = Effect.fn("ExpoPush.post")(function*(tokens: ReadonlyArray<string>, message: PushMessage) {
        const response = yield* Effect.tryPromise({
          try: (signal) => fetch(url, { method: "POST", signal, headers, body: JSON.stringify(toMessages(tokens, message)) }),
          catch: (cause) => new ExpoPushError({ status: 0, retryable: true, cause })
        })
        if (!response.ok) {
          return yield* new ExpoPushError({ status: response.status, retryable: response.status >= 500 })
        }
      })

      const send = Effect.fn("ExpoPush.send")(function*(tokens: ReadonlyArray<string>, message: PushMessage) {
        yield* post(tokens, message).pipe(
          Effect.timeoutOrElse({
            duration: "5 seconds",
            orElse: () => Effect.fail(new ExpoPushError({ status: 0, retryable: true }))
          }),
          Effect.retry(retrySchedule)
        )
      })

      return ExpoPush.of({ send })
    })
  )
}

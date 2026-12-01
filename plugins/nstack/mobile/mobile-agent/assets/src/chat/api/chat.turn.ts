import { ConfigProvider, Effect, Layer, Logger, ManagedRuntime, Predicate, Schema } from "effect"

/** Runs one Effect with the services of the Worker. It takes only an Effect that has no error left. */
export type Run<R> = <A>(effect: Effect.Effect<A, never, R>) => Promise<A>

/** What a tool gets from the server: the user of the chat, `run`, and `remind`. */
export type Turn<R> = {
  readonly userId: string
  readonly run: Run<R>
  /** Schedules a message that the agent starts. */
  readonly remind: (at: Date, about: string) => Promise<void>
}

/** The `inputSchema` of a tool, from an Effect Schema. The model gets its JSON Schema, and the SDK checks each input with it. */
export const toolInput = <S extends Schema.ConstraintDecoder<unknown>>(schema: S) =>
  Schema.toStandardSchemaV1(Schema.toStandardJSONSchemaV1(schema))

/** The `contextSchema` of a tool. */
export const turn = <R>() =>
  Schema.toStandardSchemaV1(Schema.declare((context): context is Turn<R> =>
    Predicate.hasProperty(context, "userId") && Predicate.hasProperty(context, "run") && Predicate.hasProperty(context, "remind")))

// The text settings of the Worker feed `Config`. A binding (an object) is not a setting.
const settings = (env: object) =>
  ConfigProvider.layer(
    ConfigProvider.fromEnv({
      env: Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
    })
  )

const logger = Logger.layer([Logger.consoleJson])

// One runtime for one call, because the database client is for one request.
export const makeRun = <R, ER>(makeLayer: (env: Env) => Layer.Layer<R, ER>, env: Env, chat: string): Run<R> =>
  async (effect) => {
    const runtime = ManagedRuntime.make(makeLayer(env).pipe(Layer.provide(settings(env)), Layer.provideMerge(logger), Layer.orDie))
    try {
      return await runtime.runPromise(effect.pipe(Effect.annotateLogs({ chat })))
    } finally {
      await runtime.dispose()
    }
  }

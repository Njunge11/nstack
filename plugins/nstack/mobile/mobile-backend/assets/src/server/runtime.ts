import { ConfigProvider, Effect, Layer, Logger, ManagedRuntime } from "effect"
import { createMiddleware } from "hono/factory"
import type { AuthEnv } from "./auth"

// `Env` is the global type that `wrangler types` writes to worker-configuration.d.ts.
// `c.var.user` and `c.var.session` are the session of the request: see `src/server/auth.ts`.
export type AppEnv<R> = {
  Bindings: Env
  Variables: AuthEnv["Variables"] & { run: <A>(effect: Effect.Effect<A, never, R>) => Promise<A> }
}

// The text settings of the Worker feed `Config`. A binding (an object) is not a setting.
const settings = (env: object) =>
  ConfigProvider.layer(
    ConfigProvider.fromEnv({
      env: Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
    })
  )

// One JSON line for each log entry.
const logger = Logger.layer([Logger.consoleJson])

// One runtime for one request, because the database client is for one request.
// `c.var.run` is the only way a route runs an Effect: it adds the request to
// each log line and makes one span for the request.
export const withRuntime = <R, ER>(makeLayer: (env: Env) => Layer.Layer<R, ER>) =>
  createMiddleware<AppEnv<R>>(async (c, next) => {
    // A test can call a route with no environment.
    const env: Partial<Env> = c.env ?? {}
    const layer = makeLayer(c.env).pipe(
      Layer.provide(settings(env)),
      Layer.provideMerge(logger),
      Layer.orDie
    )
    const runtime = ManagedRuntime.make(layer)
    const request = `${c.req.method} ${c.req.path}`
    c.set("run", (effect) =>
      runtime.runPromise(effect.pipe(Effect.annotateLogs({ request }), Effect.withSpan(request))))
    try {
      await next()
    } finally {
      await runtime.dispose()
    }
  })

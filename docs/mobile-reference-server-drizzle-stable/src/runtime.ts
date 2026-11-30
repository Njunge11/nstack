import { type Layer, ManagedRuntime } from "effect"
import { createMiddleware } from "hono/factory"

// `Env` is the global type that `wrangler types` writes to worker-configuration.d.ts.
export type AppEnv<R> = {
  Bindings: Env
  Variables: { runtime: ManagedRuntime.ManagedRuntime<R, never> }
}

// One runtime for one request, because the database client is for one request.
export const withRuntime = <R>(makeLayer: (env: Env) => Layer.Layer<R>) =>
  createMiddleware<AppEnv<R>>(async (c, next) => {
    const runtime = ManagedRuntime.make(makeLayer(c.env))
    c.set("runtime", runtime)
    try {
      await next()
    } finally {
      await runtime.dispose()
    }
  })

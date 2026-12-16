// The part of the Workers runtime module that the server uses: custom spans.
declare module "cloudflare:workers" {
  export interface Span {
    setAttribute(
      key: string,
      value: string | number | boolean | undefined,
    ): Span;
    recordException(exception: Error | string): void;
    setStatus(status: {
      code: "unset" | "ok" | "error";
      message?: string;
    }): Span;
  }
  export const tracing: {
    enterSpan<T>(name: string, callback: (span: Span) => T): T;
  };
}

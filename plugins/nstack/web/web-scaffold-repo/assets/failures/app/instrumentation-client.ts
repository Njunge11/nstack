import { reportBrowserError } from "@/lib/trpc/failure";

// Errors that no error boundary catches: event handlers and async code (Next.js, "instrumentation-client").
addEventListener("error", (event) => reportBrowserError(event.error, "window"));
addEventListener("unhandledrejection", (event) => reportBrowserError(event.reason, "promise"));

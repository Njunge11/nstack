"use client";
import { QueryErrorResetBoundary } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Button } from "{{SCOPE}}/ui";
import { describeFailure, reportBrowserError } from "@/lib/trpc/failure";

/** One section of a page: its failure shows in its place, and "Try again" fetches its queries again. */
export function SectionBoundary({ children }: { children: ReactNode }) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          onError={(error) => reportBrowserError(error, "section")}
          fallbackRender={({ error, resetErrorBoundary }) => <SectionError error={error} retry={resetErrorBoundary} />}
        >
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function SectionError({ error, retry }: { error: unknown; retry: () => void }) {
  const { message, reference } = describeFailure(error);
  return (
    <div role="alert" data-slot="section-error" className="flex flex-col items-start gap-2 rounded-lg border p-4">
      <p className="text-sm">{message}</p>
      {reference ? <p className="text-xs text-muted-foreground">Reference: {reference}</p> : null}
      <Button variant="outline" size="sm" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

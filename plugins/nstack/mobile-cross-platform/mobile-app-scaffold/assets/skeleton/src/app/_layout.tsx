import * as Sentry from "@sentry/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ErrorBoundary as RouteErrorBoundary, Stack } from "expo-router";
import * as Updates from "expo-updates";

// Crashes and unhandled errors of the phone go to Sentry. With no DSN, nothing is sent.
Sentry.init({ dsn: process.env.EXPO_PUBLIC_SENTRY_DSN });
// Each error names the JavaScript that ran: an update, or the bundle inside the build.
Sentry.setTag("expo-update-id", Updates.updateId ?? "embedded");

const queryClient = new QueryClient();

// A screen that throws while it draws shows Expo Router's retry screen, and Sentry gets the error.
export const ErrorBoundary =
  Sentry.wrapExpoRouterErrorBoundary(RouteErrorBoundary);

function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <Stack screenOptions={{ headerShown: false }} />
    </QueryClientProvider>
  );
}

export default Sentry.wrap(RootLayout);

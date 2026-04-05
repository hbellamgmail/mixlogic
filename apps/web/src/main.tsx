import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from "@tanstack/react-query";

import { Toaster } from "sonner";

import {
  getAuthErrorRedirectUrl,
  isAuthBootstrapQuery,
  isUnauthorizedTrpcError,
} from "./lib/auth-errors";
import { trpc, createTrpcClient } from "./lib/trpc";
import { AuthProvider } from "./hooks/use-auth";
import { App } from "./App";
import { PwaReloadPrompt } from "./components/pwa-reload-prompt";
import "./styles.css";

function redirectToAuthError(errorCode = "session_expired") {
  const nextUrl = getAuthErrorRedirectUrl(window.location.href, errorCode);
  if (nextUrl && nextUrl !== window.location.href) {
    window.location.href = nextUrl;
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, retry: 1 },
  },
  queryCache: new QueryCache({
    onError(error, query) {
      if (!import.meta.env.PROD || !isUnauthorizedTrpcError(error)) {
        return;
      }

      // Let the auth bootstrap query render the landing/access states instead
      // of bouncing the browser back into the WorkOS flow.
      if (isAuthBootstrapQuery(query.queryKey)) {
        return;
      }

      redirectToAuthError();
    },
  }),
  mutationCache: new MutationCache({
    onError(error) {
      if (!import.meta.env.PROD || !isUnauthorizedTrpcError(error)) {
        return;
      }

      redirectToAuthError();
    },
  }),
});
const trpcClient = createTrpcClient();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <App />
            <Toaster richColors position="top-right" />
            <PwaReloadPrompt />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </trpc.Provider>
  </React.StrictMode>,
);

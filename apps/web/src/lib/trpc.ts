import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";

import type { AppRouter } from "@dcop/api/routers";
import { getCurrentActiveTenant } from "./active-tenant";

export const trpc = createTRPCReact<AppRouter>();

/* ------------------------------------------------------------------ */
/*  Dev-mode user switching                                            */
/* ------------------------------------------------------------------ */

let currentDevEmail = "admin@demo.dcop.dev";

/** Update the dev-mode email sent with every request. */
export function setDevEmail(email: string) {
  currentDevEmail = email;
}

/** Get the current dev-mode email. */
export function getDevEmail() {
  return currentDevEmail;
}

/* ------------------------------------------------------------------ */
/*  Client factory                                                     */
/* ------------------------------------------------------------------ */

export function createTrpcClient() {
  return trpc.createClient({
    links: [
      httpBatchLink({
        url: "/trpc",
        transformer: superjson,
        headers() {
          const h: Record<string, string> = {};
          const tenantId = getCurrentActiveTenant();
          if (tenantId) {
            h["x-tenant-id"] = tenantId;
          }
          if (import.meta.env.DEV) {
            h["x-dev-user-email"] = currentDevEmail;
          }
          return h;
        },
      }),
    ],
  });
}

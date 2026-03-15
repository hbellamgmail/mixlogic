import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";

import type { AppRouter } from "@dcop/api/routers";

export const trpc = createTRPCReact<AppRouter>();

export function createTrpcClient() {
  return trpc.createClient({
    links: [
      httpBatchLink({
        url: "/trpc",
        transformer: superjson,
        headers() {
          return {
            "x-tenant-id": "demo-tenant",
            "x-dev-user-email": "admin@demo.dcop.dev",
          };
        },
      }),
    ],
  });
}

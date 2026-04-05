import { TRPCClientError } from "@trpc/client";

export function isUnauthorizedTrpcError(error: unknown): boolean {
  return error instanceof TRPCClientError && error.data?.code === "UNAUTHORIZED";
}

export function isAuthBootstrapQuery(queryKey: unknown): boolean {
  const parts = collectStringParts(queryKey);
  return parts.includes("user") && parts.includes("me");
}

export function getAuthErrorRedirectUrl(
  currentUrl: string,
  errorCode = "session_expired",
): string | null {
  const url = new URL(currentUrl);
  if (url.searchParams.has("error")) {
    return null;
  }

  url.pathname = "/";
  url.search = "";
  url.searchParams.set("error", errorCode);
  url.hash = "";
  return url.toString();
}

function collectStringParts(value: unknown): string[] {
  if (typeof value === "string") {
    return [value.toLowerCase()];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectStringParts(item));
  }

  if (value && typeof value === "object") {
    return Object.values(value).flatMap((item) => collectStringParts(item));
  }

  return [];
}

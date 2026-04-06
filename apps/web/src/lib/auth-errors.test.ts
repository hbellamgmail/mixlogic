import assert from "node:assert/strict";
import test from "node:test";

import { getAuthErrorRedirectUrl, isAuthBootstrapQuery } from "./auth-errors";

test("isAuthBootstrapQuery matches the user.me bootstrap query key", () => {
  const queryKey = [["user", "me"], { input: undefined, type: "query" }];

  assert.equal(isAuthBootstrapQuery(queryKey), true);
});

test("isAuthBootstrapQuery ignores unrelated query keys", () => {
  const queryKey = [["member", "list"], { input: undefined, type: "query" }];

  assert.equal(isAuthBootstrapQuery(queryKey), false);
});

test("getAuthErrorRedirectUrl routes unauthorized users to the landing page", () => {
  const nextUrl = getAuthErrorRedirectUrl("http://example.com/dispatch");

  assert.equal(nextUrl, "http://example.com/?error=session_expired");
});

test("getAuthErrorRedirectUrl preserves callback error banners", () => {
  const nextUrl = getAuthErrorRedirectUrl("http://example.com/?error=not_invited");

  assert.equal(nextUrl, null);
});

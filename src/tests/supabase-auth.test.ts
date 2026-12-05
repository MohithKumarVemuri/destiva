import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getSafeNextPath,
  getSupabasePublicConfig,
  isSupabaseAuthEnabled,
} from "@/lib/supabase/config";
import {
  buildLoginRedirectPath,
  isAuthPagePath,
  isProtectedApiPath,
  isProtectedPagePath,
} from "@/lib/supabase/routes";

describe("Supabase Auth Config & Route Protection", () => {
  it("parses Supabase public config safely and supports publishable or anon keys", () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    try {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      assert.equal(getSupabasePublicConfig(), null);
      assert.equal(isSupabaseAuthEnabled(), false);

      process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-url";
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_123";
      assert.equal(getSupabasePublicConfig(), null);

      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abc123.supabase.co";
      assert.deepEqual(getSupabasePublicConfig(), {
        url: "https://abc123.supabase.co",
        key: "sb_publishable_123",
      });
      assert.equal(isSupabaseAuthEnabled(), true);

      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "legacy_anon_key";
      assert.deepEqual(getSupabasePublicConfig(), {
        url: "https://abc123.supabase.co",
        key: "legacy_anon_key",
      });
    } finally {
      if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;

      if (prevPub === undefined)
        delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;

      if (prevAnon === undefined)
        delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
    }
  });

  it("sanitizes next redirect paths to prevent open redirects", () => {
    assert.equal(getSafeNextPath("/organiser"), "/organiser");
    assert.equal(getSafeNextPath("/saved?tab=all"), "/saved?tab=all");
    assert.equal(getSafeNextPath("//evil.com"), "/");
    assert.equal(getSafeNextPath("https://evil.com"), "/");
    assert.equal(getSafeNextPath(null), "/");
  });

  it("classifies protected pages, protected APIs, auth pages, and public routes", () => {
    for (const path of [
      "/profile",
      "/saved",
      "/bookings",
      "/organiser",
      "/organiser/events/new",
      "/venue",
      "/admin",
    ]) {
      assert.equal(isProtectedPagePath(path), true, `Expected ${path} protected`);
      assert.equal(isProtectedApiPath(path), false);
    }

    for (const apiPath of [
      "/api/saved/toggle",
      "/api/organiser/events",
      "/api/organiser/events/123/status",
      "/api/uploads/poster",
    ]) {
      assert.equal(
        isProtectedApiPath(apiPath),
        true,
        `Expected ${apiPath} protected`,
      );
      assert.equal(isProtectedPagePath(apiPath), false);
    }

    for (const publicPath of [
      "/",
      "/explore",
      "/events/morning-badminton",
      "/categories/sports",
      "/api/events",
      "/api/health",
      "/api/auth/login",
      "/auth/callback",
    ]) {
      assert.equal(isProtectedPagePath(publicPath), false);
      assert.equal(isProtectedApiPath(publicPath), false);
    }

    assert.equal(isAuthPagePath("/auth/login"), true);
    assert.equal(isAuthPagePath("/auth/register"), true);
    assert.equal(isAuthPagePath("/auth/callback"), false);
  });

  it("builds safe login redirect targets preserving path and query", () => {
    assert.equal(
      buildLoginRedirectPath("/organiser/events/new", "?draft=1"),
      "/auth/login?next=%2Forganiser%2Fevents%2Fnew%3Fdraft%3D1",
    );
    assert.equal(
      buildLoginRedirectPath("//evil.com", ""),
      "/auth/login?next=%2F",
    );
  });
});

import { afterEach, describe, expect, it } from "vitest";

import { friendlyError, getGeminiApiKey, verifyUser } from "./gemini.server";

describe("gemini.server", () => {
  const originalKey = process.env["GEMINI_API_KEY"];
  const originalSupabaseUrl = process.env["SUPABASE_URL"];
  const originalSupabaseKey = process.env["SUPABASE_PUBLISHABLE_KEY"];

  afterEach(() => {
    if (originalKey === undefined) delete process.env["GEMINI_API_KEY"];
    else process.env["GEMINI_API_KEY"] = originalKey;
    if (originalSupabaseUrl === undefined) delete process.env["SUPABASE_URL"];
    else process.env["SUPABASE_URL"] = originalSupabaseUrl;
    if (originalSupabaseKey === undefined) delete process.env["SUPABASE_PUBLISHABLE_KEY"];
    else process.env["SUPABASE_PUBLISHABLE_KEY"] = originalSupabaseKey;
  });

  it("reads and trims GEMINI_API_KEY from process.env", () => {
    delete process.env["GEMINI_API_KEY"];
    expect(getGeminiApiKey()).toBeUndefined();

    process.env["GEMINI_API_KEY"] = "  placeholder-gemini-key  ";
    expect(getGeminiApiKey()).toBe("placeholder-gemini-key");
  });

  it("maps Gemini API error status codes to user-friendly messages", () => {
    expect(friendlyError({ statusCode: 401 })).toContain("key is invalid");
    expect(friendlyError({ statusCode: 403 })).toContain("key is invalid");
    expect(friendlyError({ statusCode: 429 })).toContain("rate limit");
    expect(friendlyError({ statusCode: 503 })).toContain("temporarily unavailable");
    expect(friendlyError(new Error("unknown"))).toBe(
      "AI MILI couldn't answer just now. Please try again.",
    );
  });

  it("reports missing server-side Supabase settings instead of mislabeling the request as unauthorized", async () => {
    delete process.env["SUPABASE_URL"];
    delete process.env["SUPABASE_PUBLISHABLE_KEY"];
    const result = await verifyUser(
      new Request("http://localhost/api/city-info", {
        headers: { authorization: "Bearer header.payload.signature" },
      }),
    );

    expect(result).toBeInstanceOf(Response);
    if (result instanceof Response) {
      expect(result.status).toBe(500);
      await expect(result.json()).resolves.toEqual({
        error:
          "Supabase server auth is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.",
      });
    }
  });
});

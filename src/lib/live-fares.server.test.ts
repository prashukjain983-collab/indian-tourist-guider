import { afterEach, describe, expect, it, vi } from "vitest";

import { getTinyFishRun, startTinyFishRun } from "./live-fares.server";

describe("live-fares.server (TinyFish direct API)", () => {
  const originalKey = process.env["TINYFISH_API_KEY"];

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalKey === undefined) delete process.env["TINYFISH_API_KEY"];
    else process.env["TINYFISH_API_KEY"] = originalKey;
  });

  it("returns a setup error when TINYFISH_API_KEY is missing", async () => {
    delete process.env["TINYFISH_API_KEY"];
    const res = await startTinyFishRun({
      source: "redBus",
      url: "https://www.redbus.in/",
      goal: "Search buses",
    });
    expect(res).toEqual({
      error: "Live fares require TINYFISH_API_KEY in the server environment.",
    });
  });

  it("calls TinyFish run-async endpoint with X-API-Key header", async () => {
    process.env["TINYFISH_API_KEY"] = "test-placeholder-key";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ run_id: "123e4567-e89b-12d3-a456-426614174000" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await startTinyFishRun({
      source: "redBus",
      url: "https://www.redbus.in/",
      goal: "Search buses",
    });

    expect(res).toEqual({ runId: "123e4567-e89b-12d3-a456-426614174000" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://agent.tinyfish.ai/v1/automation/run-async");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["X-API-Key"]).toBe("test-placeholder-key");
  });

  it("polls TinyFish /v1/runs/{id} endpoint with X-API-Key header", async () => {
    process.env["TINYFISH_API_KEY"] = "test-placeholder-key";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "QUEUED" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await getTinyFishRun("123e4567-e89b-12d3-a456-426614174000");

    expect(res).toEqual({ ok: true, run: { status: "QUEUED" } });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://agent.tinyfish.ai/v1/runs/123e4567-e89b-12d3-a456-426614174000");
    expect((init.headers as Record<string, string>)["X-API-Key"]).toBe("test-placeholder-key");
  });

  it("returns a safe error message on 401 without exposing the key", async () => {
    process.env["TINYFISH_API_KEY"] = "secret-test-key-value";
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response("Unauthorized secret-test-key-value", { status: 401 })),
    );

    const res = await startTinyFishRun({
      source: "redBus",
      url: "https://www.redbus.in/",
      goal: "Search buses",
    });

    expect(res).toEqual({ error: "The TinyFish API key is invalid or unauthorized." });
    expect(JSON.stringify(res)).not.toContain("secret-test-key-value");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret-test-key-value");
  });

  it("reports an invalid start response without returning provider data", async () => {
    process.env["TINYFISH_API_KEY"] = "test-placeholder-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{", { status: 200 })));

    await expect(
      startTinyFishRun({
        source: "redBus",
        url: "https://www.redbus.in/",
        goal: "Search buses",
      }),
    ).resolves.toEqual({ error: "The live fare service returned an invalid response." });
  });
});

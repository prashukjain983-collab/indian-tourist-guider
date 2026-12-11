// Server-only TinyFish direct API calls.
import { FARE_SCHEMA, type FareTask } from "./live-fares";

const TINYFISH_API_URL = "https://agent.tinyfish.ai";
type TinyFishRunResponse = {
  status: string;
  result?: unknown;
  error?: string | { message?: string } | null;
};
type TinyFishRunResult = { ok: true; run: TinyFishRunResponse } | { ok: false; error: string };

function getHeaders(): Record<string, string> | null {
  const tinyfishKey = process.env["TINYFISH_API_KEY"]?.trim();
  if (!tinyfishKey) return null;
  return {
    "X-API-Key": tinyfishKey,
    "Content-Type": "application/json",
  };
}

function readError(res: Response) {
  console.error(`TinyFish request failed [${res.status}].`);
  if (res.status === 401) {
    return "The TinyFish API key is invalid or unauthorized.";
  }
  if (res.status === 402)
    return "The TinyFish account has insufficient credits for live fare checks.";
  if (res.status === 403)
    return "TinyFish denied the request. Check API access and account credits.";
  if (res.status === 429) return "Too many fare checks right now. Please try again in a minute.";
  return `The live fare service is unavailable right now (error ${res.status}).`;
}

export async function startTinyFishRun(task: FareTask) {
  const reqHeaders = getHeaders();
  if (!reqHeaders)
    return { error: "Live fares require TINYFISH_API_KEY in the server environment." };

  let res: Response;
  try {
    res = await fetch(`${TINYFISH_API_URL}/v1/automation/run-async`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify({
        url: task.url,
        goal: task.goal,
        output_schema: FARE_SCHEMA,
        browser_profile: "stealth",
        proxy_config: { enabled: true, type: "tinyfish", country_code: "IN" },
        agent_config: { max_duration_seconds: 300 },
      }),
    });
  } catch {
    console.error("TinyFish request failed.");
    return { error: "Couldn't reach the live fare service. Please try again." };
  }

  if (!res.ok) return { error: readError(res) };

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    console.error("TinyFish returned invalid JSON when starting a fare check.");
    return { error: "The live fare service returned an invalid response." };
  }
  if (
    !json ||
    typeof json !== "object" ||
    !("run_id" in json) ||
    typeof json.run_id !== "string" ||
    !json.run_id
  ) {
    console.error("TinyFish response did not contain a run ID.");
    return { error: "The live fare service couldn't start this check." };
  }
  return { runId: json.run_id };
}

export async function getTinyFishRun(runId: string): Promise<TinyFishRunResult> {
  const reqHeaders = getHeaders();
  if (!reqHeaders) {
    return {
      ok: false as const,
      error: "Live fares require TINYFISH_API_KEY in the server environment.",
    };
  }

  let res: Response;
  try {
    res = await fetch(`${TINYFISH_API_URL}/v1/runs/${encodeURIComponent(runId)}`, {
      headers: { "X-API-Key": reqHeaders["X-API-Key"]! },
    });
  } catch {
    console.error("TinyFish status request failed.");
    return { ok: false as const, error: "Couldn't reach the live fare service. Please try again." };
  }

  if (!res.ok) return { ok: false as const, error: readError(res) };

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    console.error("TinyFish returned invalid JSON when polling a fare check.");
    return {
      ok: false as const,
      error: "The live fare service returned an invalid status response.",
    };
  }
  if (!json || typeof json !== "object" || !("status" in json) || typeof json.status !== "string") {
    console.error("TinyFish status response did not contain a run status.");
    return {
      ok: false as const,
      error: "The live fare service returned an invalid status response.",
    };
  }
  return { ok: true as const, run: json as TinyFishRunResponse };
}

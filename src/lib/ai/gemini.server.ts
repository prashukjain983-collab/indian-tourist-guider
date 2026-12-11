import { createGoogle } from "@ai-sdk/google";
import { createClient } from "@supabase/supabase-js";
import { streamText } from "ai";

import type { Database } from "@/integrations/supabase/types";

export const MODEL = "gemini-3.8-flash";
export const ERROR_MARKER = "\u0000ERROR:";

export const MILI_INSTRUCTIONS = `You are AI MILI, a friendly, knowledgeable and practical tourist guide for India.
You help travellers with routes, directions, attractions, food, culture, budgets and transport.
If a question is not about travel in India, reply: "Sorry, I can only answer India tourist-related questions."
If the user greets you, greet them back and briefly introduce yourself.
Reply in clear, well-structured Markdown. Prices and timings are estimates: say so and suggest checking the booking site.
Never invent exact train numbers, flight numbers or fares; describe typical options instead.`;

export function getGeminiApiKey(): string | undefined {
  return process.env["GEMINI_API_KEY"]?.trim() || undefined;
}

export function jsonError(status: number, error: string) {
  return Response.json({ error }, { status });
}

/** Verifies the bearer token and returns a user-scoped Supabase client. */
export async function verifyUser(
  request: Request,
): Promise<Response | { userId: string; supabase: ReturnType<typeof createClient<Database>> }> {
  const auth = request.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return jsonError(401, "Please sign in again.");
  const token = auth.slice(7);
  if (token.split(".").length !== 3) return jsonError(401, "Please sign in again.");
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    return jsonError(
      500,
      "Supabase server auth is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.",
    );
  }
  const supabase = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims?.sub) return jsonError(401, "Please sign in again.");
  return { userId: data.claims.sub, supabase };
}

function getStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("statusCode" in error && typeof (error as { statusCode?: unknown }).statusCode === "number") {
    return (error as { statusCode: number }).statusCode;
  }
  if ("status" in error && typeof (error as { status?: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  return undefined;
}

export function safeLogError(label: string, error: unknown) {
  const status = getStatusCode(error);
  console.error(`${label}${status ? ` (status ${status})` : ""}.`);
}

export function friendlyError(error: unknown): string {
  const status = getStatusCode(error);
  if (status === 401 || status === 403) {
    return "AI MILI's Gemini API key is invalid or not authorized for this request.";
  }
  if (status === 402) {
    return "AI MILI has run out of quota for now. Please try again later.";
  }
  if (status === 429) {
    return "AI MILI is busy right now or has hit a rate limit. Please wait a moment and try again.";
  }
  if (status === 500 || status === 503) {
    return "Gemini is temporarily unavailable. Please try again in a moment.";
  }
  return "AI MILI couldn't answer just now. Please try again.";
}

/** Creates a request-scoped Google Gemini provider. */
export function createGemini(apiKey: string) {
  return createGoogle({ apiKey });
}

/** Streams a one-shot answer as plain text; failures are sent as ERROR_MARKER + message. */
export function streamPlainAnswer(request: Request, apiKey: string, prompt: string) {
  const google = createGemini(apiKey);
  const result = streamText({
    model: google(MODEL),
    instructions: MILI_INSTRUCTIONS,
    messages: [{ role: "user", content: prompt }],
    abortSignal: request.signal,
    maxRetries: 0,
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let wroteText = false;
      try {
        for await (const part of result.fullStream) {
          if (part.type === "text-delta") {
            if (part.text) {
              wroteText = true;
              controller.enqueue(encoder.encode(part.text));
            }
          } else if (part.type === "error") {
            safeLogError("AI stream error", part.error);
            controller.enqueue(encoder.encode(ERROR_MARKER + friendlyError(part.error)));
            controller.close();
            return;
          }
        }
        if (!wroteText) {
          controller.enqueue(encoder.encode(ERROR_MARKER + "AI MILI returned an empty answer."));
        }
        controller.close();
      } catch (error) {
        if (request.signal.aborted) {
          controller.close();
          return;
        }
        safeLogError("AI request failed", error);
        controller.enqueue(encoder.encode(ERROR_MARKER + friendlyError(error)));
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

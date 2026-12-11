import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/server-auth";
import { fareTask, isValidTravelDate, normalizeFares, type FareOption } from "./live-fares";
import { getTinyFishRun, startTinyFishRun } from "./live-fares.server";

const startInput = z.object({
  mode: z.enum(["flight", "train", "bus"]),
  from: z.string().trim().min(2).max(150),
  to: z.string().trim().min(2).max(150),
  date: z.string().refine((d) => isValidTravelDate(d), "Pick a date within the next 4 months."),
});

export const startFareCheck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => startInput.parse(data))
  .handler(async ({ data }) => {
    const task = fareTask(data.mode, data.from, data.to, data.date);
    const started = await startTinyFishRun(task);
    return { ...started, source: task.source };
  });

export type FareCheckState =
  | { status: "running" }
  | { status: "done"; options: FareOption[] }
  | { status: "failed"; error: string };

export const getFareCheck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) =>
    z
      .object({
        runId: z
          .string()
          .trim()
          .regex(/^[a-zA-Z0-9_-]+$/)
          .max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }): Promise<FareCheckState> => {
    const run = await getTinyFishRun(data.runId);
    if (!run.ok) {
      return { status: "failed", error: run.error };
    }
    if (
      run.run.status === "PENDING" ||
      run.run.status === "QUEUED" ||
      run.run.status === "RUNNING"
    ) {
      return { status: "running" };
    }
    if (run.run.status === "COMPLETED") {
      const options = normalizeFares(run.run.result);
      if (options.length === 0)
        return { status: "failed", error: "No fares were shown for this route and date." };
      return { status: "done", options };
    }
    const errMsg = typeof run.run.error === "string" ? run.run.error : run.run.error?.message;
    return {
      status: "failed",
      error: errMsg ? `Fare check stopped: ${errMsg}` : "The fare check didn't finish.",
    };
  });

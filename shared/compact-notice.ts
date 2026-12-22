import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

export const COMPACT_NOTICE_KIND = "compact-notice";
export const COMPACT_NOTICE_VERSION = 1;

export const compactCommandSchema = z.enum(["compact", "compress"]);
export type CompactCommand = z.output<typeof compactCommandSchema>;

const COMPACT_COMMAND_RE = /^\/(compact|compress)(?:\s|$)/i;

export function parseCompactCommand(text: string): CompactCommand | null {
  const match = COMPACT_COMMAND_RE.exec(text.trim());
  if (!match) {
    return null;
  }
  return match[1].toLowerCase() === "compress" ? "compress" : "compact";
}

export const compactNoticeSchema = z.object({
  status: z.enum(["completed", "failed"]),
  trigger: z.enum(["manual", "auto"]).default("manual"),
  command: compactCommandSchema.optional(),
  errorMessage: z.string().optional(),
});

export type CompactNoticeData = z.output<typeof compactNoticeSchema>;

export function formatCompactNoticeTitle(
  data: Pick<CompactNoticeData, "status" | "trigger" | "command">,
): string {
  const label = data.command === "compress" ? "Compress" : "Compact";
  if (data.status === "failed") {
    return `${label} failed`;
  }
  if (data.trigger === "auto") {
    return "Auto-compact completed";
  }
  return `${label} completed`;
}

export const compactStatusSubscription = defineSubscription({
  name: "compact-status",
  input: z.object({
    agentId: z.string(),
  }),
  event: z.object({
    text: z.string().nullable(),
  }),
});

import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";

export const COMPACT_NOTICE_KIND = "compact-notice";
export const COMPACT_NOTICE_VERSION = 1;

export const compactNoticeSchema = z.object({
  status: z.enum(["completed", "failed"]),
  trigger: z.enum(["manual", "auto"]).default("manual"),
  errorMessage: z.string().optional(),
});

export type CompactNoticeData = z.output<typeof compactNoticeSchema>;

export const compactStatusSubscription = defineSubscription({
  name: "compact-status",
  input: z.object({
    agentId: z.string(),
  }),
  event: z.object({
    text: z.string().nullable(),
  }),
});

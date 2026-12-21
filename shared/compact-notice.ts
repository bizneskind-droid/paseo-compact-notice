import { z } from "zod";

export const COMPACT_NOTICE_KIND = "compact-notice";
export const COMPACT_NOTICE_VERSION = 1;

export const COMPACT_COMMAND_KIND = "compact-command";
export const COMPACT_COMMAND_VERSION = 1;

export const compactNoticeSchema = z.object({
  status: z.enum(["completed", "failed"]),
  trigger: z.enum(["manual", "auto"]).default("manual"),
  errorMessage: z.string().optional(),
  commandMessageId: z.string().optional(),
});

export type CompactNoticeData = z.output<typeof compactNoticeSchema>;

export const compactCommandSchema = z.object({
  text: z.string(),
  messageId: z.string().optional(),
});

export type CompactCommandData = z.output<typeof compactCommandSchema>;

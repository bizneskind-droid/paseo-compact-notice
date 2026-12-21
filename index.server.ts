import type { PluginServerContext } from "@getpaseo/plugin/server";
import {
  COMPACT_NOTICE_KIND,
  COMPACT_NOTICE_VERSION,
  type CompactNoticeData,
} from "./shared/compact-notice";

const COMPACT_COMMAND_RE = /^\/compact(?:\s|$)/i;

export default function contribute(server: PluginServerContext) {
  const unhookAfter = server.addHook("agent.turn.after", async (event, context) => {
    if (event.agent.background || event.outcome.kind === "canceled") {
      return;
    }

    const agentRef = context.paseo.agents.ref(event.agent.id);
    let entries: Array<{ turnId?: string | null; item: Record<string, unknown> }> = [];
    try {
      const page = await agentRef.timeline.refetch({
        direction: "tail",
        limit: 1,
        wholeTurns: true,
      });
      entries = page.entries as Array<{ turnId?: string | null; item: Record<string, unknown> }>;
    } catch {
      return;
    }

    const turnEntries = event.turnId
      ? entries.filter((entry) => entry.turnId === event.turnId)
      : entries;

    let isManualCompact = false;
    let commandMessageId: string | undefined;
    let compactionItem: { trigger?: string } | null = null;

    for (const { item } of turnEntries) {
      if (
        item.type === "user_message" &&
        typeof item.text === "string" &&
        COMPACT_COMMAND_RE.test(item.text.trim())
      ) {
        isManualCompact = true;
        commandMessageId =
          typeof item.messageId === "string"
            ? item.messageId
            : typeof item.clientMessageId === "string"
              ? item.clientMessageId
              : undefined;
      } else if (item.type === "compaction") {
        compactionItem = {
          trigger: typeof item.trigger === "string" ? item.trigger : undefined,
        };
      }
    }

    if (!isManualCompact && !compactionItem) {
      return;
    }

    const status: CompactNoticeData["status"] =
      event.outcome.kind === "failed" ? "failed" : "completed";
    const trigger: CompactNoticeData["trigger"] =
      compactionItem?.trigger === "auto" && !isManualCompact ? "auto" : "manual";

    const data: CompactNoticeData = {
      status,
      trigger,
      ...(commandMessageId ? { commandMessageId } : {}),
      ...(event.outcome.kind === "failed" ? { errorMessage: event.outcome.error.message } : {}),
    };

    const rowId = `compact-${event.turnId ?? Date.now()}`;

    try {
      await agentRef.timeline.append({
        type: "plugin",
        id: rowId,
        kind: COMPACT_NOTICE_KIND,
        version: COMPACT_NOTICE_VERSION,
        data,
      });
    } catch {
      // Timeline append failed; still try notification.
    }

    const title = status === "failed" ? "Compact failed" : "Compact completed";
    const body =
      status === "failed"
        ? data.errorMessage ?? "Context compaction failed"
        : event.agent.title
          ? `${event.agent.title}: compact completed`
          : "compact completed";

    try {
      await server.notifications.send({
        title,
        body,
        key: `compact-notice:${event.agent.id}:${rowId}`,
        open: { type: "agent", agentId: event.agent.id },
        data: { agentId: event.agent.id },
      });
    } catch {
      // Best-effort notification.
    }
  });

  return () => {
    unhookAfter();
  };
}

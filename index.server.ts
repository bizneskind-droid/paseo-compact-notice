import type { PluginServerContext } from "@getpaseo/plugin/server";
import {
  COMPACT_NOTICE_KIND,
  COMPACT_NOTICE_VERSION,
  compactStatusSubscription,
  formatCompactNoticeTitle,
  parseCompactCommand,
  type CompactCommand,
  type CompactNoticeData,
} from "./shared/compact-notice";

export default function contribute(server: PluginServerContext) {
  const activeCompactByAgent = new Map<string, string>();
  const subscribersByAgent = new Map<string, Set<(text: string | null) => void>>();

  function setActiveCompact(agentId: string, text: string | null): void {
    const prev = activeCompactByAgent.get(agentId) ?? null;
    if (prev === text) {
      return;
    }
    if (text === null) {
      activeCompactByAgent.delete(agentId);
    } else {
      activeCompactByAgent.set(agentId, text);
    }
    const listeners = subscribersByAgent.get(agentId);
    if (listeners) {
      for (const notify of listeners) {
        notify(text);
      }
    }
  }

  server.handle(compactStatusSubscription, ({ agentId }, context) => {
    const push = (text: string | null) => {
      void context.push({ text }).catch(() => {});
    };

    let listeners = subscribersByAgent.get(agentId);
    if (!listeners) {
      listeners = new Set();
      subscribersByAgent.set(agentId, listeners);
    }
    listeners.add(push);
    push(activeCompactByAgent.get(agentId) ?? null);

    return () => {
      listeners.delete(push);
      if (listeners.size === 0) {
        subscribersByAgent.delete(agentId);
      }
    };
  });

  const unhookBefore = server.addHook("agent.turn.before", async (event, context) => {
    if (event.agent.background) {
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

    for (const { item } of turnEntries) {
      if (
        item.type === "user_message" &&
        typeof item.text === "string" &&
        parseCompactCommand(item.text) !== null
      ) {
        setActiveCompact(event.agent.id, item.text.trim());
        return;
      }
    }
  });

  const unhookClose = server.addHook("agent.close.after", async (event) => {
    setActiveCompact(event.agent.id, null);
  });

  const unhookAfter = server.addHook("agent.turn.after", async (event, context) => {
    setActiveCompact(event.agent.id, null);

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

    let manualCommand: CompactCommand | null = null;
    let compactionItem: { trigger?: string } | null = null;

    for (const { item } of turnEntries) {
      if (item.type === "user_message" && typeof item.text === "string") {
        const command = parseCompactCommand(item.text);
        if (command) {
          manualCommand = command;
        }
      } else if (item.type === "compaction") {
        compactionItem = {
          trigger: typeof item.trigger === "string" ? item.trigger : undefined,
        };
      }
    }

    if (!manualCommand && !compactionItem) {
      return;
    }

    const status: CompactNoticeData["status"] =
      event.outcome.kind === "failed" ? "failed" : "completed";
    const trigger: CompactNoticeData["trigger"] =
      compactionItem?.trigger === "auto" && !manualCommand ? "auto" : "manual";

    const data: CompactNoticeData = {
      status,
      trigger,
      ...(manualCommand ? { command: manualCommand } : {}),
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

    const agentTitle = event.agent.title?.trim();
    const title = formatCompactNoticeTitle(data);
    const body =
      status === "failed"
        ? data.errorMessage ??
          agentTitle ??
          (data.command === "compress" ? "Context compression failed" : "Context compaction failed")
        : agentTitle || "Ready for your next message";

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
    unhookBefore();
    unhookClose();
    unhookAfter();
    activeCompactByAgent.clear();
    subscribersByAgent.clear();
  };
}

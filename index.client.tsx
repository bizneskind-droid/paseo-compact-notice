import {
  useAgent,
  type PluginClientContext,
  type PluginTimelineItemProps,
} from "@getpaseo/plugin/client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  COMPACT_COMMAND_KIND,
  COMPACT_COMMAND_VERSION,
  COMPACT_NOTICE_KIND,
  COMPACT_NOTICE_VERSION,
  compactCommandSchema,
  compactNoticeSchema,
  type CompactCommandData,
  type CompactNoticeData,
} from "./shared/compact-notice";

const COMPACT_COMMAND_RE = /^\/compact(?:\s|$)/i;

const completedByAgent = new Map<string, Set<string>>();
const latestNoticeTsByAgent = new Map<string, number>();
const listeners = new Set<() => void>();

function subscribeCompleted(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function markCompactCompleted(agentId: string, commandMessageId: string | undefined, noticeTs: number): void {
  let changed = false;

  if (commandMessageId) {
    let set = completedByAgent.get(agentId);
    if (!set) {
      set = new Set();
      completedByAgent.set(agentId, set);
    }
    if (!set.has(commandMessageId)) {
      set.add(commandMessageId);
      changed = true;
    }
  }

  const prevTs = latestNoticeTsByAgent.get(agentId) ?? 0;
  if (noticeTs > prevTs) {
    latestNoticeTsByAgent.set(agentId, noticeTs);
    changed = true;
  }

  if (changed) {
    for (const listener of listeners) {
      listener();
    }
  }
}

function isCommandCompleted(agentId: string, messageId: string | undefined, commandTs: number): boolean {
  if (messageId && completedByAgent.get(agentId)?.has(messageId)) {
    return true;
  }
  const latestTs = latestNoticeTsByAgent.get(agentId);
  if (latestTs !== undefined && latestTs >= commandTs) {
    return true;
  }
  return false;
}

function CompactNoticeRow({ agentId, item, theme, layout, timestamp }: PluginTimelineItemProps<CompactNoticeData>) {
  const data = item.data;
  const isFailed = data.status === "failed";
  const noticeTs = timestamp.getTime();

  useEffect(() => {
    markCompactCompleted(agentId, data.commandMessageId, noticeTs);
  }, [agentId, data.commandMessageId, noticeTs]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        wrapper: {
          width: "100%",
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          paddingVertical: layout.compact ? 14 : 18,
          marginVertical: layout.compact ? 4 : 6,
        },
        line: {
          flex: 1,
          height: 1,
          backgroundColor: "#262627",
        },
        label: {
          fontSize: (theme.fontSize?.base ?? 15) - 1,
          fontWeight: "400",
          color: isFailed ? theme.colors.statusDanger : "#c8c6c7",
          textAlign: "center",
        },
      }),
    [theme, layout.compact, isFailed],
  );

  const text = isFailed
    ? data.errorMessage
      ? `Compact failed: ${data.errorMessage}`
      : "Compact failed"
    : data.trigger === "auto"
      ? "Auto-compact completed"
      : "Compact completed";

  return (
    <View style={styles.wrapper} pointerEvents="none">
      <View style={styles.line} />
      <Text style={styles.label}>{text}</Text>
      <View style={styles.line} />
    </View>
  );
}

function CompactCommandRow({ agentId, item, theme, layout, timestamp }: PluginTimelineItemProps<CompactCommandData>) {
  const agent = useAgent(agentId);
  const commandTs = timestamp.getTime();
  const completed = useSyncExternalStore(
    subscribeCompleted,
    () => isCommandCompleted(agentId, item.data.messageId, commandTs),
    () => true,
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        row: {
          width: "100%",
          alignItems: "flex-end",
          paddingVertical: layout.compact ? 4 : 6,
        },
        bubble: {
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 14,
          backgroundColor: theme.colors.surface2,
          borderWidth: 1,
          borderColor: theme.colors.border,
        },
        text: {
          fontSize: theme.fontSize?.base ?? 15,
          color: theme.colors.foreground,
        },
      }),
    [theme, layout.compact],
  );

  if (completed || agent?.status !== "running") {
    return null;
  }

  return (
    <View style={styles.row} pointerEvents="none">
      <View style={styles.bubble}>
        <Text style={styles.text}>{item.data.text}</Text>
      </View>
    </View>
  );
}

export default function contribute(client: PluginClientContext) {
  const unregNotice = client.addTimelineRenderer({
    kind: COMPACT_NOTICE_KIND,
    version: COMPACT_NOTICE_VERSION,
    schema: compactNoticeSchema,
    Component: CompactNoticeRow,
  });
  const unregCommand = client.addTimelineRenderer({
    kind: COMPACT_COMMAND_KIND,
    version: COMPACT_COMMAND_VERSION,
    schema: compactCommandSchema,
    Component: CompactCommandRow,
  });
  const unregTransformer = client.addTimelineTransformer({
    id: "hide-compact-command",
    query: { itemType: "user_message" },
    transform({ item }) {
      if (typeof item.text === "string" && COMPACT_COMMAND_RE.test(item.text.trim())) {
        const messageId = item.messageId ?? item.clientMessageId;
        return {
          items: [
            {
              type: "plugin",
              id: `compact-cmd-${messageId ?? "msg"}`,
              kind: COMPACT_COMMAND_KIND,
              version: COMPACT_COMMAND_VERSION,
              data: {
                text: item.text.trim(),
                ...(messageId ? { messageId } : {}),
              },
            },
          ],
        };
      }
      return undefined;
    },
  });
  return () => {
    unregNotice();
    unregCommand();
    unregTransformer();
  };
}

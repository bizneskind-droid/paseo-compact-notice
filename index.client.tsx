import {
  useAgent,
  useSubscription,
  type PluginChatFooterItemProps,
  type PluginClientContext,
  type PluginTimelineItemProps,
} from "@getpaseo/plugin/client";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  COMPACT_NOTICE_KIND,
  COMPACT_NOTICE_VERSION,
  compactNoticeSchema,
  compactStatusSubscription,
  type CompactNoticeData,
} from "./shared/compact-notice";

const COMPACT_COMMAND_RE = /^\/compact(?:\s|$)/i;

function CompactNoticeRow({ item, theme, layout }: PluginTimelineItemProps<CompactNoticeData>) {
  const data = item.data;
  const isFailed = data.status === "failed";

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

function ActiveCompactFooter({ agentId, theme, layout }: PluginChatFooterItemProps) {
  const agent = useAgent(agentId);
  const [activeText, setActiveText] = useState<string | null>(null);

  useEffect(() => {
    setActiveText(null);
  }, [agentId]);

  useSubscription(compactStatusSubscription, { agentId }, (event) => {
    setActiveText(event.text);
  });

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

  if (!activeText || agent?.status !== "running") {
    return null;
  }

  return (
    <View style={styles.row} pointerEvents="none">
      <View style={styles.bubble}>
        <Text style={styles.text}>{activeText}</Text>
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
  const unregFooter = client.addChatFooterItem({
    id: "active-compact-command",
    Component: ActiveCompactFooter,
  });
  const unregTransformer = client.addTimelineTransformer({
    id: "hide-compact-command",
    query: { itemType: "user_message" },
    transform({ item }) {
      if (typeof item.text === "string" && COMPACT_COMMAND_RE.test(item.text.trim())) {
        return { items: [] };
      }
      return undefined;
    },
  });
  return () => {
    unregNotice();
    unregFooter();
    unregTransformer();
  };
}

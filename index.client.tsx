import type { PluginClientContext, PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  COMPACT_NOTICE_KIND,
  COMPACT_NOTICE_VERSION,
  compactNoticeSchema,
  type CompactNoticeData,
} from "./shared/compact-notice";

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

const COMPACT_COMMAND_RE = /^\/compact(?:\s|$)/i;

export default function contribute(client: PluginClientContext) {
  const unregRenderer = client.addTimelineRenderer({
    kind: COMPACT_NOTICE_KIND,
    version: COMPACT_NOTICE_VERSION,
    schema: compactNoticeSchema,
    Component: CompactNoticeRow,
  });
  const unregTransformer = client.addTimelineTransformer({
    id: "hide-compact-command",
    query: { itemType: "user_message" },
    transform({ item, phase }) {
      if (phase !== "complete") return undefined;
      if (typeof item.text === "string" && COMPACT_COMMAND_RE.test(item.text.trim())) {
        return { items: [] };
      }
      return undefined;
    },
  });
  return () => {
    unregRenderer();
    unregTransformer();
  };
}

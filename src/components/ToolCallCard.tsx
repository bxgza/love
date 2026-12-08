import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { toolLinks, toolMeta, toolSummary, type ToolPart } from "../lib/opencode";
import { fonts, radius, space } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { Dot, hapticLight } from "./ui";

function domainOf(url: string) {
  try {
    return url.replace(/^https?:\/\//i, "").split("/")[0].replace(/^www\./i, "");
  } catch {
    return url;
  }
}

export function SourceLinks({ urls }: { urls: string[] }) {
  const { colors } = useTheme();
  if (!urls.length) return null;
  return (
    <View style={{ marginTop: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 6 }}>
        <Ionicons name="link-outline" size={12} color={colors.textMuted} />
        <Text style={{ fontFamily: fonts.latin, fontSize: 11, color: colors.textMuted, letterSpacing: 0.4 }}>
          来源 · {urls.length}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {urls.map((url, index) => (
          <Pressable
            key={`${url}-${index}`}
            onPress={() => {
              hapticLight();
              Linking.openURL(url).catch(() => {});
            }}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              maxWidth: "100%",
              paddingHorizontal: 9,
              paddingVertical: 6,
              borderRadius: radius.full,
              backgroundColor: colors.surfaceAlt,
              borderWidth: 1,
              borderColor: colors.border,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <View
              style={{
                width: 16,
                height: 16,
                borderRadius: 8,
                backgroundColor: index % 2 === 0 ? colors.accentSoft : colors.mintSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: fonts.latin,
                  fontSize: 8,
                  color: index % 2 === 0 ? colors.accentDeep : colors.mint,
                }}
              >
                {domainOf(url).slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={{ fontFamily: fonts.latinMedium, fontSize: 11.5, color: colors.textSecondary, maxWidth: 210 }}
            >
              {domainOf(url)}
            </Text>
            <Ionicons name="open-outline" size={11} color={colors.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function ToolCallCard({ part }: { part: ToolPart }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const meta = toolMeta(part.tool);
  const links = part.state.status === "completed" ? toolLinks(part) : [];
  const isSearch = part.tool === "websearch" || part.tool === "webfetch";

  const status =
    part.state.status === "completed"
      ? { label: "完成", color: colors.mint, icon: "checkmark-circle" as const, pulse: false }
      : part.state.status === "error"
        ? { label: "失败", color: colors.danger, icon: "alert-circle" as const, pulse: false }
        : part.state.status === "running"
          ? { label: "进行中", color: colors.caramel, icon: "ellipse" as const, pulse: true }
          : { label: "等待", color: colors.textMuted, icon: "time-outline" as const, pulse: false };

  const tint = isSearch ? colors.mintSoft : colors.surfaceAlt;
  const iconTint = isSearch ? colors.mint : colors.accentDeep;

  const output = part.state.status === "completed" ? part.state.output : "";
  const error = part.state.status === "error" ? part.state.error : "";
  const duration =
    (part.state.status === "completed" || part.state.status === "error") && part.state.time
      ? Math.max(0, part.state.time.end - part.state.time.start)
      : 0;

  const copyOutput = async () => {
    await Clipboard.setStringAsync(output || error || toolSummary(part));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <View
      style={{
        marginVertical: 5,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: part.state.status === "error" ? colors.danger + "66" : colors.border,
        backgroundColor: colors.surfaceAlt + "",
        overflow: "hidden",
      }}
    >
      <Pressable
        onPress={() => {
          hapticLight();
          setExpanded((value) => !value);
        }}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 11,
          paddingVertical: 10,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: tint,
          }}
        >
          <Ionicons name={meta.icon as any} size={17} color={iconTint} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={{ fontFamily: fonts.latin, fontSize: 13, color: colors.text }}>{meta.label}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Dot color={status.color} size={6} pulse={status.pulse} />
              <Text style={{ fontFamily: fonts.latinMedium, fontSize: 10.5, color: status.color }}>
                {status.label}
              </Text>
            </View>
            {duration > 0 ? (
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10, color: colors.textMuted }}>
                {(duration / 1000).toFixed(1)}s
              </Text>
            ) : null}
          </View>
          <Text
            numberOfLines={expanded ? 2 : 1}
            style={{ fontFamily: fonts.latinRegular, fontSize: 11.5, color: colors.textSecondary, marginTop: 2 }}
          >
            {toolSummary(part)}
          </Text>
        </View>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={14} color={colors.textMuted} />
      </Pressable>

      {expanded ? (
        <View style={{ paddingHorizontal: 11, paddingBottom: 11 }}>
          {error ? (
            <Text
              style={{
                fontFamily: fonts.latinRegular,
                fontSize: 12,
                lineHeight: 18,
                color: colors.danger,
                backgroundColor: colors.dangerSoft,
                padding: 9,
                borderRadius: radius.sm,
              }}
            >
              {error}
            </Text>
          ) : null}
          {output ? (
            <View
              style={{
                backgroundColor: colors.codeBg,
                borderRadius: radius.sm,
                padding: 10,
                maxHeight: 220,
              }}
            >
              <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false}>
                <Text
                  selectable
                  style={{
                    fontFamily: "monospace",
                    fontSize: 11,
                    lineHeight: 17,
                    color: colors.codeText,
                  }}
                >
                  {output.slice(0, 12_000)}
                </Text>
              </ScrollView>
              <Pressable
                onPress={copyOutput}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 8, alignSelf: "flex-end" }}
              >
                <Ionicons name={copied ? "checkmark" : "copy-outline"} size={12} color={colors.mint} />
                <Text style={{ fontFamily: fonts.latinMedium, fontSize: 10.5, color: colors.mint }}>
                  {copied ? "已复制" : "复制输出"}
                </Text>
              </Pressable>
            </View>
          ) : null}
          {part.state.status === "running" ? (
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12, color: colors.textSecondary }}>
              {meta.verb}…
            </Text>
          ) : null}
        </View>
      ) : null}

      {links.length ? (
        <View style={{ paddingHorizontal: 11, paddingBottom: 10 }}>
          <SourceLinks urls={links} />
        </View>
      ) : null}
    </View>
  );
}

import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Session, SessionStatus } from "@opencode-ai/sdk/client";
import { dateBucket, projectLabel, relativeTime, sessionTitle } from "../lib/opencode";
import { isHiddenSession } from "../lib/aiCopy";
import { fonts, radius, space } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { IkemenBadge } from "./IkemenMascot";
import { IconButton, SquishyButton, hapticLight } from "./ui";

export function SessionDrawer({
  visible,
  onClose,
  sessions,
  currentId,
  status,
  loading,
  onSelect,
  onNew,
  onRefresh,
}: {
  visible: boolean;
  onClose: () => void;
  sessions: Session[];
  currentId?: string | null;
  status: Record<string, SessionStatus>;
  loading?: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRefresh?: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const width = Math.min(342, Dimensions.get("window").width * 0.86);
  const slide = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (visible) {
      slide.setValue(0);
      Animated.spring(slide, {
        toValue: 1,
        useNativeDriver: true,
        speed: 22,
        bounciness: 2,
      }).start();
    } else {
      setQuery("");
    }
  }, [visible, slide]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sessions.filter(
      (session) =>
        !session.parentID &&
        !isHiddenSession(session.id, session.title) &&
        (!q || sessionTitle(session).toLowerCase().includes(q)),
    );
    const buckets: Record<string, Session[]> = {};
    for (const session of list) {
      const bucket = dateBucket(session.time.updated);
      (buckets[bucket] ??= []).push(session);
    }
    return ["今天", "昨天", "最近 7 天", "更早"]
      .map((title) => ({ title, data: buckets[title] ?? [] }))
      .filter((group) => group.data.length > 0);
  }, [sessions, query]);

  const total = sessions.filter(
    (session) => !session.parentID && !isHiddenSession(session.id, session.title),
  ).length;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1 }}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={onClose}
          accessibilityLabel="关闭历史对话"
        />
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width,
            backgroundColor: colors.bgElevated,
            borderRightWidth: 1,
            borderRightColor: colors.border,
            paddingTop: insets.top + 8,
            paddingBottom: Math.max(insets.bottom, 12),
            transform: [
              {
                translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }),
              },
            ],
            opacity: slide,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 9,
              paddingHorizontal: space.lg,
              paddingBottom: space.md,
            }}
          >
            <IkemenBadge size={36} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.text }}>
                历史对话
              </Text>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 9.5, color: colors.textMuted }}>
                阿澈陪你聊过的 {total} 段
              </Text>
            </View>
            <IconButton icon="close" onPress={onClose} accessibilityLabel="关闭" size={36} />
          </View>

          <View style={{ paddingHorizontal: space.lg, gap: 10 }}>
            <SquishyButton
              label="开个新话题"
              icon="add"
              fullWidth
              onPress={() => {
                hapticLight();
                onNew();
              }}
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                backgroundColor: colors.surface,
                borderRadius: radius.full,
                borderWidth: 1,
                borderColor: colors.border,
                paddingHorizontal: space.md,
              }}
            >
              <Ionicons name="search" size={14} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="搜索聊过的话题"
                placeholderTextColor={colors.textMuted}
                style={{
                  flex: 1,
                  height: 38,
                  color: colors.text,
                  fontFamily: fonts.latinMedium,
                  fontSize: 12.5,
                }}
              />
              {onRefresh ? (
                <Pressable
                  onPress={() => {
                    hapticLight();
                    onRefresh();
                  }}
                  hitSlop={8}
                  style={{ padding: 4 }}
                >
                  <Ionicons name="refresh-outline" size={15} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <ScrollView
            style={{ flex: 1, marginTop: space.sm }}
            contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.lg }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {loading && !groups.length ? (
              <View style={{ alignItems: "center", paddingVertical: space.xl }}>
                <ActivityIndicator size="small" color={colors.accent} />
                <Text
                  style={{
                    fontFamily: fonts.latinRegular,
                    fontSize: 11.5,
                    color: colors.textSecondary,
                    marginTop: space.sm,
                  }}
                >
                  正在翻聊天记录…
                </Text>
              </View>
            ) : null}

            {!loading && !groups.length ? (
              <Text
                style={{
                  fontFamily: fonts.latinRegular,
                  fontSize: 12,
                  lineHeight: 18,
                  color: colors.textMuted,
                  textAlign: "center",
                  paddingVertical: space.xl,
                  paddingHorizontal: space.lg,
                }}
              >
                还没有聊过的记录。\n先开个话头，让阿澈认识你吧。
              </Text>
            ) : null}

            {groups.map((group) => (
              <View key={group.title} style={{ marginTop: space.sm }}>
                <Text
                  style={{
                    fontFamily: fonts.latin,
                    fontSize: 10,
                    letterSpacing: 0.8,
                    color: colors.textMuted,
                    marginBottom: 6,
                    marginLeft: 2,
                  }}
                >
                  {group.title}
                </Text>
                <View style={{ gap: 7 }}>
                  {group.data.map((session) => {
                    const active = session.id === currentId;
                    const busy = status[session.id]?.type === "busy";
                    return (
                      <Pressable
                        key={session.id}
                        onPress={() => {
                          hapticLight();
                          onSelect(session.id);
                        }}
                        style={({ pressed }) => ({
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 9,
                          padding: 10,
                          borderRadius: radius.md,
                          borderWidth: 1,
                          borderColor: active ? colors.accent : colors.border,
                          backgroundColor: active ? colors.accentSoft : colors.surface,
                          opacity: pressed ? 0.8 : 1,
                        })}
                      >
                        <View
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 11,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: busy ? colors.caramelSoft : active ? colors.surface : colors.accentSoft,
                          }}
                        >
                          <Ionicons
                            name={busy ? "hourglass-outline" : "chatbubble-ellipses-outline"}
                            size={16}
                            color={busy ? colors.caramel : colors.accentDeep}
                          />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: fonts.latinMedium,
                              fontSize: 12.5,
                              color: colors.text,
                            }}
                          >
                            {sessionTitle(session)}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: fonts.latinRegular,
                              fontSize: 9.5,
                              color: colors.textMuted,
                              marginTop: 2,
                            }}
                          >
                            {busy ? "正在回复…" : `${projectLabel(session.directory)} · ${relativeTime(session.time.updated)}`}
                          </Text>
                        </View>
                        {active ? (
                          <View
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: 3,
                              backgroundColor: colors.accent,
                            }}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>

          <Text
            style={{
              fontFamily: fonts.latinRegular,
              fontSize: 9.5,
              color: colors.textMuted,
              textAlign: "center",
              paddingHorizontal: space.lg,
            }}
          >
            对话都保存在你自己的电脑里
          </Text>
        </Animated.View>
      </View>
    </Modal>
  );
}

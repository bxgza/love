import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Animated, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, radius, shadow, space } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { hapticLight, hapticMedium } from "./ui";

export function ChatInput({
  value,
  onChangeText,
  onSend,
  onStop,
  busy,
  disabled,
  searchEnabled,
  onToggleSearch,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  disabled?: boolean;
  searchEnabled: boolean;
  onToggleSearch: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scale = useMemo(() => new Animated.Value(1), []);
  const canSend = value.trim().length > 0 && !disabled;

  return (
    <View
      style={{
        paddingHorizontal: space.md,
        paddingTop: space.sm,
        paddingBottom: Math.max(insets.bottom, 10),
        backgroundColor: colors.bg,
      }}
    >
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: 10,
          paddingTop: 8,
          paddingBottom: 8,
          ...shadow(colors.shadow),
          shadowOpacity: 0.1,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 4,
        }}
      >
        {searchEnabled ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              backgroundColor: colors.mintSoft,
              alignSelf: "flex-start",
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: radius.full,
              marginBottom: 6,
              marginLeft: 2,
            }}
          >
            <Ionicons name="globe-outline" size={11} color={colors.mint} />
            <Text style={{ fontFamily: fonts.latinMedium, fontSize: 10.5, color: colors.mint }}>
              联网优先 · 由 Agent 使用 websearch
            </Text>
            <Pressable onPress={onToggleSearch} hitSlop={6}>
              <Ionicons name="close" size={11} color={colors.mint} />
            </Pressable>
          </View>
        ) : null}

        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
          <Pressable
            accessibilityLabel="切换联网搜索提示"
            onPress={() => {
              hapticLight();
              onToggleSearch();
            }}
            style={({ pressed }) => ({
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: searchEnabled ? colors.mintSoft : colors.surfaceAlt,
              opacity: pressed ? 0.65 : 1,
              marginBottom: 1,
            })}
          >
            <Ionicons
              name="globe-outline"
              size={18}
              color={searchEnabled ? colors.mint : colors.textMuted}
            />
          </Pressable>

          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={disabled ? "先连接电脑上的 OpenCode 哦" : "想对阿澈说点什么…"}
            placeholderTextColor={colors.textMuted}
            multiline
            editable={!disabled}
            style={{
              flex: 1,
              minHeight: 38,
              maxHeight: 132,
              paddingTop: 8,
              paddingBottom: 8,
              paddingHorizontal: 2,
              color: colors.text,
              fontSize: 15.5,
              lineHeight: 22,
              textAlignVertical: "top",
            }}
            selectionColor={colors.accent}
          />

          {busy ? (
            <Pressable
              accessibilityLabel="停止生成"
              onPress={() => {
                hapticMedium();
                onStop();
              }}
              style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.dangerSoft,
                opacity: pressed ? 0.7 : 1,
                marginBottom: 0,
              })}
            >
              <View
                style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: colors.danger }}
              />
            </Pressable>
          ) : (
            <Pressable
              accessibilityLabel="发送"
              disabled={!canSend}
              onPressIn={() =>
                Animated.spring(scale, { toValue: 0.9, useNativeDriver: true, speed: 40 }).start()
              }
              onPressOut={() =>
                Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 40 }).start()
              }
              onPress={() => {
                if (!canSend) return;
                hapticMedium();
                onSend();
              }}
              style={{ marginBottom: 0 }}
            >
              <Animated.View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: canSend ? colors.accent : colors.surfaceAlt,
                  transform: [{ scale }],
                }}
              >
                <Ionicons
                  name="arrow-up"
                  size={20}
                  color={canSend ? colors.onAccent : colors.textMuted}
                />
              </Animated.View>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

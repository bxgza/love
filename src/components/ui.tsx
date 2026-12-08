import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, radius, shadow, space } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

export function hapticLight() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function hapticMedium() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function hapticSuccess() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: "primary" | "secondary" | "ghost" | "soft" | "danger";
  size?: "md" | "lg";
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  fullWidth?: boolean;
};

export function SquishyButton({
  label,
  onPress,
  icon,
  variant = "primary",
  size = "md",
  loading,
  disabled,
  style,
  textStyle,
  fullWidth,
}: ButtonProps) {
  const { colors } = useTheme();
  const lift = useMemo(() => new Animated.Value(0), []);
  const scale = useMemo(() => new Animated.Value(1), []);

  const animation = (toValue: number, scaleTo: number) => {
    Animated.parallel([
      Animated.spring(lift, { toValue, useNativeDriver: true, speed: 34, bounciness: 4 }),
      Animated.spring(scale, { toValue: scaleTo, useNativeDriver: true, speed: 34, bounciness: 6 }),
    ]).start();
  };

  const palette = {
    primary: { bg: colors.accent, fg: colors.onAccent, lip: colors.accentDeep, border: "transparent" },
    secondary: { bg: colors.surface, fg: colors.text, lip: colors.borderStrong, border: colors.border },
    ghost: { bg: "transparent", fg: colors.textSecondary, lip: "transparent", border: "transparent" },
    soft: { bg: colors.accentSoft, fg: colors.accentDeep, lip: colors.accent, border: "transparent" },
    danger: { bg: colors.dangerSoft, fg: colors.danger, lip: colors.danger, border: "transparent" },
  }[variant];

  const isDisabled = disabled || loading;
  const height = size === "lg" ? 56 : 46;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={isDisabled}
      onPressIn={() => {
        if (isDisabled) return;
        animation(3, 0.98);
        hapticLight();
      }}
      onPressOut={() => animation(0, 1)}
      onPress={onPress}
      style={[fullWidth ? { alignSelf: "stretch" } : { alignSelf: "flex-start" }, style]}
    >
      <Animated.View
        style={[
          {
            backgroundColor: palette.lip,
            borderRadius: radius.lg,
            paddingBottom: variant === "ghost" ? 0 : 3,
            opacity: isDisabled ? 0.5 : 1,
            transform: [{ scale }],
            alignSelf: "stretch",
          },
        ]}
      >
        <Animated.View
          style={[
            {
              height,
              borderRadius: radius.lg,
              paddingHorizontal: size === "lg" ? 26 : 20,
              backgroundColor: palette.bg,
              borderWidth: variant === "secondary" ? 1 : 0,
              borderColor: palette.border,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              transform: [{ translateY: lift }],
            },
          ]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={palette.fg} />
          ) : icon ? (
            <Ionicons name={icon} size={size === "lg" ? 20 : 18} color={palette.fg} />
          ) : null}
          <Text
            style={[
              {
                color: palette.fg,
                fontFamily: fonts.latin,
                fontSize: size === "lg" ? 17 : 15,
                letterSpacing: 0.2,
              },
              textStyle,
            ]}
          >
            {label}
          </Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  size = 40,
  color,
  background,
  accessibilityLabel,
  style,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  size?: number;
  color?: string;
  background?: string;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        hapticLight();
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: radius.full,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: background ?? "transparent",
          opacity: pressed ? 0.6 : 1,
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.52)} color={color ?? colors.textSecondary} />
    </Pressable>
  );
}

export function Chip({
  label,
  icon,
  active,
  onPress,
  tone = "neutral",
  style,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  active?: boolean;
  onPress?: () => void;
  tone?: "neutral" | "accent" | "mint" | "caramel";
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const palette = {
    neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
    accent: { bg: colors.accentSoft, fg: colors.accentDeep },
    mint: { bg: colors.mintSoft, fg: colors.mint },
    caramel: { bg: colors.caramelSoft, fg: colors.caramel },
  }[tone];
  const background = active ? colors.accent : palette.bg;
  const foreground = active ? colors.onAccent : palette.fg;
  const content = (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 12,
          paddingVertical: 7,
          borderRadius: radius.full,
          backgroundColor: background,
          borderWidth: 1,
          borderColor: active ? colors.accent : colors.border,
          alignSelf: "flex-start",
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={foreground} /> : null}
      <Text style={{ color: foreground, fontFamily: fonts.latinMedium, fontSize: 12.5 }}>{label}</Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      {content}
    </Pressable>
  );
}

export function Card({
  children,
  style,
  padding = space.lg,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const content = (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.82 : 1 })}>
      {content}
    </Pressable>
  );
}

export function SectionLabel({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = useTheme();
  return (
    <Text
      style={[
        {
          fontFamily: fonts.latin,
          fontSize: 11.5,
          letterSpacing: 1.4,
          textTransform: "uppercase",
          color: colors.textMuted,
          marginBottom: space.sm,
          marginLeft: space.xs,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Sheet({
  visible,
  onClose,
  title,
  children,
  scroll = false,
  maxHeightRatio = 0.86,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  scroll?: boolean;
  maxHeightRatio?: number;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const slide = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    if (visible) {
      Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 24, bounciness: 3 }).start();
    } else {
      slide.setValue(0);
    }
  }, [visible, slide]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={onClose}
          accessibilityLabel="关闭"
        />
        <Animated.View
          style={{
            maxHeight: `${Math.round(maxHeightRatio * 100)}%`,
            backgroundColor: colors.bgElevated,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            borderWidth: 1,
            borderBottomWidth: 0,
            borderColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 12),
            transform: [
              {
                translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }),
              },
            ],
            opacity: slide,
          }}
        >
          <View style={{ alignItems: "center", paddingTop: 10 }}>
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong }} />
          </View>
          {title ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: space.xl,
                paddingTop: space.md,
                paddingBottom: space.sm,
              }}
            >
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>{title}</Text>
              <IconButton icon="close" onPress={onClose} accessibilityLabel="关闭" />
            </View>
          ) : null}
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.lg }}
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={{ paddingHorizontal: space.xl, paddingTop: title ? 0 : space.md }}>{children}</View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

export function Dot({ color, size = 8, pulse = false }: { color: string; size?: number; pulse?: boolean }) {
  const opacity = useMemo(() => new Animated.Value(1), []);
  useEffect(() => {
    if (!pulse) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.3, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, opacity]);
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: pulse ? opacity : 1,
      }}
    />
  );
}

export function EmptyState({
  title,
  body,
  action,
  children,
}: {
  title: string;
  body?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", paddingHorizontal: space.xl, paddingVertical: space.xxl }}>
      {children}
      <Text
        style={{
          fontFamily: fonts.display,
          fontSize: 20,
          color: colors.text,
          marginTop: space.lg,
          textAlign: "center",
        }}
      >
        {title}
      </Text>
      {body ? (
        <Text
          style={{
            fontFamily: fonts.latinRegular,
            fontSize: 14,
            lineHeight: 21,
            color: colors.textSecondary,
            textAlign: "center",
            marginTop: 6,
            maxWidth: 300,
          }}
        >
          {body}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: space.lg }}>{action}</View> : null}
    </View>
  );
}

export function useCardShadow() {
  const { colors } = useTheme();
  return shadow(colors.shadow);
}

import { useEffect, useMemo } from "react";
import { Animated, Easing, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeProvider";

type Mood = "happy" | "wink" | "sleepy";

const SKIN_TOP = "#FFEBE0";
const SKIN_BOTTOM = "#F3CDB8";
const SKIN_SHADOW = "#D9A78F";
const HAIR = "#2E2236";
const HAIR_HI = "#453353";
const SUIT = "#2A2130";
const LAPEL = "#3B2E47";
const SHIRT = "#F7EEF4";
const TIE = "#C4436E";
const GOLD = "#E6C07A";
const IRIS = "#C79A45";
const DARK = "#39202A";
const MOUTH = "#8A4A50";

export function IkemenMascot({
  size = 120,
  float = true,
  mood = "happy",
  style,
}: {
  size?: number;
  float?: boolean;
  mood?: Mood;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, scheme } = useTheme();
  const bob = useMemo(() => new Animated.Value(0), []);
  const twinkle = useMemo(() => new Animated.Value(0.3), []);

  useEffect(() => {
    if (!float) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    const spark = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(twinkle, { toValue: 0.2, duration: 1400, useNativeDriver: true }),
      ]),
    );
    spark.start();
    return () => {
      loop.stop();
      spark.stop();
    };
  }, [float, bob, twinkle]);

  const S = size;
  const px = (n: number) => (S * n) / 100;
  const at = (left: number, top: number, w: number, h: number): ViewStyle => ({
    position: "absolute",
    left: px(left),
    top: px(top),
    width: px(w),
    height: px(h),
  });

  const leftClosed = mood === "sleepy";
  const rightClosed = mood === "sleepy" || mood === "wink";

  const eye = (cx: number, closed: boolean) => {
    if (closed) {
      return (
        <View
          key={cx}
          style={[
            at(cx - 6.5, 46.2, 13, 1.8),
            { borderRadius: px(2), backgroundColor: DARK, transform: [{ rotate: "-4deg" }] },
          ]}
        />
      );
    }
    return (
      <View key={cx} style={[at(cx - 7, 42.4, 14, 9.2)]}>
        <View
          style={{
            position: "absolute",
            left: px(0.5),
            top: px(1),
            width: px(13),
            height: px(8),
            borderRadius: px(6),
            backgroundColor: "#FFFBF7",
          }}
        />
        <View
          style={{
            position: "absolute",
            left: px(4),
            top: px(0.9),
            width: px(6.2),
            height: px(8.2),
            borderRadius: px(4),
            backgroundColor: IRIS,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              position: "absolute",
              left: px(1.6),
              top: px(1.7),
              width: px(3),
              height: px(3.8),
              borderRadius: px(2),
              backgroundColor: "#2A1620",
            }}
          />
          <View
            style={{
              position: "absolute",
              right: px(1.2),
              top: px(1.2),
              width: px(1.8),
              height: px(1.8),
              borderRadius: px(1),
              backgroundColor: "#FFFFFF",
            }}
          />
        </View>
        <View
          style={{
            position: "absolute",
            left: 0,
            top: px(0.6),
            width: px(14),
            height: px(2),
            borderRadius: px(2),
            backgroundColor: DARK,
            transform: [{ rotate: "-4deg" }],
          }}
        />
      </View>
    );
  };

  const spike = (left: number, top: number, w: number, h: number, rotate: number, key: number) => (
    <View
      key={`spike-${key}`}
      style={[
        at(left, top, w, h),
        { backgroundColor: HAIR, borderRadius: px(4), transform: [{ rotate: `${rotate}deg` }] },
      ]}
    />
  );

  return (
    <View
      style={[
        { width: S, height: S * 1.15, overflow: "hidden", alignItems: "center" },
        style,
      ]}
    >
      <Animated.View
        style={{
          width: S,
          height: S * 1.15,
          transform: [
            { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -S * 0.05] }) },
          ],
        }}
      >
        <LinearGradient
          colors={
            scheme === "dark" ? ["#3A1F2E", "#2A2140"] : ["#FBE1EA", "#EDE5FB"]
          }
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={[at(-3, 1, 106, 106), { borderRadius: px(53), opacity: 0.9 }]}
        />
        <View
          style={[
            at(0, 4, 100, 100),
            {
              borderRadius: px(50),
              borderWidth: px(0.6),
              borderColor: scheme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.65)",
            },
          ]}
        />

        <Animated.Text
          style={{
            position: "absolute",
            right: px(2),
            top: px(6),
            fontSize: px(13),
            color: GOLD,
            opacity: twinkle,
          }}
        >
          ✦
        </Animated.Text>
        <Animated.Text
          style={{
            position: "absolute",
            left: px(1),
            top: px(40),
            fontSize: px(8),
            color: colors.lavender,
            opacity: twinkle,
          }}
        >
          ✦
        </Animated.Text>

        <View style={[at(20, 12, 60, 38), { borderRadius: px(20), backgroundColor: HAIR }]} />
        {spike(23, 8, 11, 24, -32, 0)}
        {spike(33, 5, 11, 26, -14, 1)}
        {spike(45, 3, 12, 28, 2, 2)}
        {spike(57, 5, 11, 26, 16, 3)}
        {spike(67, 9, 10, 22, 32, 4)}
        <View
          style={[
            at(40, 10, 20, 6),
            { borderRadius: px(3), backgroundColor: HAIR_HI, opacity: 0.55, transform: [{ rotate: "-8deg" }] },
          ]}
        />

        <View
          style={[
            at(7, 80, 86, 42),
            {
              borderTopLeftRadius: px(30),
              borderTopRightRadius: px(30),
              backgroundColor: SUIT,
              borderTopWidth: px(0.5),
              borderColor: "rgba(255,255,255,0.07)",
            },
          ]}
        />
        <View
          style={[
            at(32, 80, 13, 30),
            { borderRadius: px(3), backgroundColor: LAPEL, transform: [{ rotate: "14deg" }] },
          ]}
        />
        <View
          style={[
            at(55, 80, 13, 30),
            { borderRadius: px(3), backgroundColor: LAPEL, transform: [{ rotate: "-14deg" }] },
          ]}
        />
        <View
          style={{
            position: "absolute",
            left: px(40),
            top: px(80),
            width: 0,
            height: 0,
            borderLeftWidth: px(10),
            borderRightWidth: px(10),
            borderTopWidth: px(15),
            borderLeftColor: "transparent",
            borderRightColor: "transparent",
            borderTopColor: SHIRT,
          }}
        />
        <View
          style={[
            at(47.5, 80, 5, 5),
            { borderRadius: px(1.2), backgroundColor: TIE, transform: [{ rotate: "45deg" }] },
          ]}
        />
        <View style={[at(47.4, 84, 5.2, 17), { borderRadius: px(2), backgroundColor: TIE }]} />
        <View style={[at(48.4, 86, 1, 13), { backgroundColor: "#A72E55", opacity: 0.7 }]} />

        <View style={[at(43, 66, 14, 16), { backgroundColor: SKIN_BOTTOM }]} />
        <View style={[at(43, 66, 14, 5), { backgroundColor: SKIN_SHADOW, opacity: 0.35 }]} />

        <View style={[at(22, 42, 6, 11), { borderRadius: px(3), backgroundColor: SKIN_BOTTOM }]} />
        <View style={[at(72, 42, 6, 11), { borderRadius: px(3), backgroundColor: SKIN_BOTTOM }]} />

        <LinearGradient
          colors={[SKIN_TOP, SKIN_BOTTOM]}
          start={{ x: 0.3, y: 0 }}
          end={{ x: 0.7, y: 1 }}
          style={[
            at(26, 19, 48, 53),
            {
              borderTopLeftRadius: px(24),
              borderTopRightRadius: px(24),
              borderBottomLeftRadius: px(21),
              borderBottomRightRadius: px(21),
              overflow: "hidden",
            },
          ]}
        >
          <View
            style={[
              at(6, 38, 36, 20),
              { borderRadius: px(18), backgroundColor: SKIN_SHADOW, opacity: 0.12 },
            ]}
          />
        </LinearGradient>

        <View style={[at(27, 22, 24, 11), { borderRadius: px(6), backgroundColor: HAIR, transform: [{ rotate: "-20deg" }] }]} />
        <View style={[at(49, 21, 24, 11), { borderRadius: px(6), backgroundColor: HAIR, transform: [{ rotate: "20deg" }] }]} />
        <View style={[at(45, 19, 9, 16), { borderRadius: px(5), backgroundColor: HAIR, transform: [{ rotate: "8deg" }] }]} />
        <View style={[at(25.5, 30, 4, 26), { borderRadius: px(2), backgroundColor: HAIR }]} />
        <View style={[at(70.5, 30, 4, 26), { borderRadius: px(2), backgroundColor: HAIR }]} />

        <View
          style={[
            at(32.5, 37.5, 12, 1.8),
            { borderRadius: px(1), backgroundColor: DARK, transform: [{ rotate: "10deg" }] },
          ]}
        />
        <View
          style={[
            at(55.5, 37.5, 12, 1.8),
            { borderRadius: px(1), backgroundColor: DARK, transform: [{ rotate: "-10deg" }] },
          ]}
        />

        {eye(38, leftClosed)}
        {eye(62, rightClosed)}

        <View
          style={[
            at(49, 49.5, 1.2, 5),
            { borderRadius: px(1), backgroundColor: SKIN_SHADOW, transform: [{ rotate: "8deg" }] },
          ]}
        />
        <View
          style={[
            at(46, 57.5, 10, 4.5),
            {
              borderBottomWidth: px(1.8),
              borderColor: MOUTH,
              borderBottomLeftRadius: px(5),
              borderBottomRightRadius: px(5),
              transform: [{ rotate: "-6deg" }],
            },
          ]}
        />

        <View style={[at(29.5, 53, 7, 3.6), { borderRadius: px(2), backgroundColor: colors.accent, opacity: 0.22 }]} />
        <View style={[at(63.5, 53, 7, 3.6), { borderRadius: px(2), backgroundColor: colors.accent, opacity: 0.22 }]} />

        <View
          style={[
            at(70, 52.5, 3.4, 3.4),
            { borderRadius: px(2), backgroundColor: GOLD, borderWidth: px(0.5), borderColor: "#FFF6E2" },
          ]}
        />
      </Animated.View>
    </View>
  );
}

export function IkemenBadge({ size = 30 }: { size?: number }) {
  const { colors } = useTheme();
  const px = (n: number) => (size * n) / 100;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.accentSoft,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: colors.border,
        overflow: "hidden",
      }}
    >
      <View
        style={[
          { position: "absolute", top: px(10), width: px(74), height: px(46), borderRadius: px(24), backgroundColor: HAIR },
        ]}
      />
      <View
        style={{
          position: "absolute",
          top: px(4),
          left: px(18),
          width: px(20),
          height: px(32),
          borderRadius: px(7),
          backgroundColor: HAIR,
          transform: [{ rotate: "-22deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          top: px(2),
          left: px(42),
          width: px(20),
          height: px(34),
          borderRadius: px(7),
          backgroundColor: HAIR,
          transform: [{ rotate: "14deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          top: px(30),
          width: px(52),
          height: px(54),
          borderRadius: px(26),
          backgroundColor: SKIN_BOTTOM,
        }}
      />
      <View
        style={{
          position: "absolute",
          top: px(26),
          left: px(24),
          width: px(52),
          height: px(14),
          borderRadius: px(7),
          backgroundColor: HAIR,
          transform: [{ rotate: "-6deg" }],
        }}
      />
      <View
        style={{ position: "absolute", top: px(44), left: px(27), width: px(12), height: px(2), backgroundColor: DARK, transform: [{ rotate: "8deg" }] }}
      />
      <View
        style={{ position: "absolute", top: px(44), left: px(61), width: px(12), height: px(2), backgroundColor: DARK, transform: [{ rotate: "-8deg" }] }}
      />
      <View
        style={{ position: "absolute", top: px(52), left: px(30), width: px(10), height: px(6), borderRadius: px(3), backgroundColor: IRIS }}
      />
      <View
        style={{ position: "absolute", top: px(52), left: px(60), width: px(10), height: px(6), borderRadius: px(3), backgroundColor: IRIS }}
      />
      <View
        style={{
          position: "absolute",
          top: px(64),
          left: px(46),
          width: px(9),
          height: px(5),
          borderBottomWidth: px(2),
          borderColor: MOUTH,
          borderBottomLeftRadius: px(4),
          borderBottomRightRadius: px(4),
        }}
      />
      <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: px(15), backgroundColor: SUIT }} />
      <View style={{ position: "absolute", bottom: 0, left: px(47), width: px(6), height: px(13), backgroundColor: TIE }} />
    </View>
  );
}

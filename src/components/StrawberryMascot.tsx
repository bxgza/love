import { useEffect, useMemo } from "react";
import { Animated, Easing, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../theme/ThemeProvider";

type Mood = "happy" | "wink" | "sleepy";

export function StrawberryMascot({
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
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 2200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    const spark = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 1300, useNativeDriver: true }),
        Animated.timing(twinkle, { toValue: 0.25, duration: 1300, useNativeDriver: true }),
      ]),
    );
    spark.start();
    return () => {
      loop.stop();
      spark.stop();
    };
  }, [float, bob, twinkle]);

  const bodyW = size;
  const bodyH = size * 0.9;
  const seed = (left: string, top: string, rotate: string): ViewStyle => ({
    position: "absolute",
    left: `${left}%` as unknown as number,
    top: `${top}%` as unknown as number,
    width: size * 0.045,
    height: size * 0.062,
    borderRadius: size * 0.03,
    backgroundColor: "#FFE3E9",
    opacity: 0.9,
    transform: [{ rotate }],
  });

  const eye = (left: string, top: string, closed: boolean): React.ReactNode => (
    <View
      key={left}
      style={{
        position: "absolute",
        left: `${left}%` as unknown as number,
        top: `${top}%` as unknown as number,
        width: size * 0.075,
        height: closed ? size * 0.02 : size * 0.095,
        borderRadius: size * 0.05,
        backgroundColor: "#462A32",
        alignItems: "flex-start",
        justifyContent: "flex-start",
      }}
    >
      {!closed ? (
        <View
          style={{
            width: size * 0.024,
            height: size * 0.024,
            borderRadius: size * 0.02,
            backgroundColor: "#FFF6F8",
            marginLeft: size * 0.018,
            marginTop: size * 0.016,
          }}
        />
      ) : null}
    </View>
  );

  const eyeLeft = mood === "sleepy" ? "32%" : "31%";
  const eyeRight = mood === "sleepy" ? "60%" : "61%";
  const closedLeft = mood === "sleepy" || mood === "wink";
  const closedRight = mood === "sleepy";

  return (
    <View style={[{ width: bodyW * 1.24, height: bodyH * 1.2, alignItems: "center", justifyContent: "flex-end" }, style]}>
      <Animated.View
        style={{
          transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.06] }) }],
          alignItems: "center",
        }}
      >
        <Animated.Text
          style={{
            position: "absolute",
            right: -size * 0.06,
            top: -size * 0.02,
            fontSize: size * 0.17,
            color: colors.caramel,
            opacity: twinkle,
          }}
        >
          ✦
        </Animated.Text>
        <Animated.Text
          style={{
            position: "absolute",
            left: -size * 0.09,
            bottom: size * 0.06,
            fontSize: size * 0.11,
            color: colors.lavender,
            opacity: twinkle,
          }}
        >
          ✦
        </Animated.Text>

        <View style={{ width: bodyW * 0.1, height: size * 0.12, backgroundColor: "#5FAF8C", borderRadius: size * 0.04, position: "absolute", top: size * 0.005, zIndex: 3 }} />

        <View style={{ width: bodyW * 0.34, height: bodyH * 0.18, borderRadius: size * 0.1, backgroundColor: "#6FC4A0", position: "absolute", top: size * 0.045, transform: [{ rotate: "-34deg" }], zIndex: 2 }} />
        <View style={{ width: bodyW * 0.34, height: bodyH * 0.18, borderRadius: size * 0.1, backgroundColor: "#7DCFAC", position: "absolute", top: size * 0.025, zIndex: 2 }} />
        <View style={{ width: bodyW * 0.34, height: bodyH * 0.18, borderRadius: size * 0.1, backgroundColor: "#65B993", position: "absolute", top: size * 0.045, transform: [{ rotate: "34deg" }], zIndex: 2 }} />

        <LinearGradient
          colors={scheme === "dark" ? ["#FF9DB0", "#E25974"] : ["#FFA6B7", "#F2708A"]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={{
            width: bodyW,
            height: bodyH,
            borderTopLeftRadius: bodyW * 0.5,
            borderTopRightRadius: bodyW * 0.5,
            borderBottomLeftRadius: bodyW * 0.42,
            borderBottomRightRadius: bodyW * 0.42,
            marginTop: size * 0.13,
            overflow: "hidden",
            borderWidth: size * 0.01,
            borderColor: "rgba(255,255,255,0.35)",
          }}
        >
          <View style={seed("26", "30", "-18deg")} />
          <View style={seed("52", "22", "10deg")} />
          <View style={seed("72", "38", "26deg")} />
          <View style={seed("18", "52", "14deg")} />
          <View style={seed("44", "48", "-8deg")} />
          <View style={seed("64", "62", "-20deg")} />
          <View style={seed("30", "72", "16deg")} />
          <View style={seed("50", "80", "-6deg")} />

          <View
            style={{
              position: "absolute",
              left: `${18}%` as unknown as number,
              top: `${56}%` as unknown as number,
              width: size * 0.13,
              height: size * 0.075,
              borderRadius: size * 0.06,
              backgroundColor: "#FF8FA8",
              opacity: 0.65,
            }}
          />
          <View
            style={{
              position: "absolute",
              right: `${17}%` as unknown as number,
              top: `${56}%` as unknown as number,
              width: size * 0.13,
              height: size * 0.075,
              borderRadius: size * 0.06,
              backgroundColor: "#FF8FA8",
              opacity: 0.65,
            }}
          />

          {eye(eyeLeft, "42%", closedLeft)}
          {eye(eyeRight, "42%", closedRight)}

          <View
            style={{
              position: "absolute",
              left: `${44}%` as unknown as number,
              top: `${58}%` as unknown as number,
              width: size * 0.12,
              height: size * 0.07,
              borderBottomLeftRadius: size * 0.07,
              borderBottomRightRadius: size * 0.07,
              borderBottomWidth: Math.max(1.6, size * 0.016),
              borderColor: "#462A32",
            }}
          />
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

export function MascotBadge({ size = 30 }: { size?: number }) {
  const { colors, scheme } = useTheme();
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
      }}
    >
      <View
        style={{
          width: size * 0.5,
          height: size * 0.56,
          borderTopLeftRadius: size * 0.3,
          borderTopRightRadius: size * 0.3,
          borderBottomLeftRadius: size * 0.2,
          borderBottomRightRadius: size * 0.2,
          backgroundColor: scheme === "dark" ? "#F2708A" : "#F2708A",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View style={{ flexDirection: "row", gap: size * 0.07, marginTop: size * 0.06 }}>
          <View style={{ width: size * 0.05, height: size * 0.07, borderRadius: 3, backgroundColor: "#462A32" }} />
          <View style={{ width: size * 0.05, height: size * 0.07, borderRadius: 3, backgroundColor: "#462A32" }} />
        </View>
      </View>
      <View
        style={{
          position: "absolute",
          top: size * 0.12,
          width: size * 0.26,
          height: size * 0.12,
          borderRadius: 4,
          backgroundColor: "#6FC4A0",
          transform: [{ rotate: "-12deg" }],
        }}
      />
    </View>
  );
}

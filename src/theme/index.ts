export type ColorScheme = "light" | "dark";

export type Palette = {
  scheme: ColorScheme;
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentDeep: string;
  accentSoft: string;
  onAccent: string;
  mint: string;
  mintSoft: string;
  caramel: string;
  caramelSoft: string;
  lavender: string;
  lavenderSoft: string;
  border: string;
  borderStrong: string;
  bubbleUser: string;
  bubbleUserText: string;
  bubbleAi: string;
  danger: string;
  dangerSoft: string;
  success: string;
  codeBg: string;
  codeHeader: string;
  codeText: string;
  shadow: string;
  overlay: string;
};

export const lightColors: Palette = {
  scheme: "light",
  bg: "#FFF7F0",
  bgElevated: "#FFF1E7",
  surface: "#FFFFFF",
  surfaceAlt: "#FFF0E7",
  text: "#3A272B",
  textSecondary: "#7B5E5F",
  textMuted: "#AE8D8B",
  accent: "#F2708A",
  accentDeep: "#D94E6B",
  accentSoft: "#FFE0E6",
  onAccent: "#FFFFFF",
  mint: "#6FC4A0",
  mintSoft: "#DFF6EC",
  caramel: "#E29B52",
  caramelSoft: "#FDECD7",
  lavender: "#A98BDF",
  lavenderSoft: "#EFE8FD",
  border: "#F6DED3",
  borderStrong: "#E9C4B7",
  bubbleUser: "#F2708A",
  bubbleUserText: "#FFFFFF",
  bubbleAi: "#FFFFFF",
  danger: "#DF5262",
  dangerSoft: "#FFE1E4",
  success: "#3FA87B",
  codeBg: "#2A1F24",
  codeHeader: "#352830",
  codeText: "#F8EEE9",
  shadow: "#8C4C56",
  overlay: "rgba(43, 25, 29, 0.42)",
};

export const darkColors: Palette = {
  scheme: "dark",
  bg: "#171014",
  bgElevated: "#1E161B",
  surface: "#241A20",
  surfaceAlt: "#2D2027",
  text: "#FAF0EC",
  textSecondary: "#CDAFAC",
  textMuted: "#957A7D",
  accent: "#FF8DA1",
  accentDeep: "#FF6D87",
  accentSoft: "#47242F",
  onAccent: "#2C111A",
  mint: "#8FE0BC",
  mintSoft: "#203A30",
  caramel: "#F2BC7C",
  caramelSoft: "#3E2E20",
  lavender: "#C9B3FF",
  lavenderSoft: "#322842",
  border: "#35252C",
  borderStrong: "#48323A",
  bubbleUser: "#E85C79",
  bubbleUserText: "#FFF6F8",
  bubbleAi: "#241A20",
  danger: "#FF7B86",
  dangerSoft: "#48242B",
  success: "#7FD9AE",
  codeBg: "#120D10",
  codeHeader: "#1D1519",
  codeText: "#F6EAE5",
  shadow: "#000000",
  overlay: "rgba(0, 0, 0, 0.58)",
};

export const palettes: Record<ColorScheme, Palette> = {
  light: lightColors,
  dark: darkColors,
};

export const radius = {
  xs: 8,
  sm: 12,
  md: 18,
  lg: 24,
  xl: 30,
  bubble: 22,
  full: 999,
} as const;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  xxl: 32,
} as const;

export const fonts = {
  display: "ZCOOLKuaiLe_400Regular",
  round: "Baloo2_700Bold",
  roundMedium: "Baloo2_600SemiBold",
  latin: "Nunito_700Bold",
  latinMedium: "Nunito_600SemiBold",
  latinRegular: "Nunito_400Regular",
} as const;

export const fontAssets = {
  ZCOOLKuaiLe_400Regular: require("@expo-google-fonts/zcool-kuaile/400Regular/ZCOOLKuaiLe_400Regular.ttf"),
  Baloo2_400Regular: require("@expo-google-fonts/baloo-2/400Regular/Baloo2_400Regular.ttf"),
  Baloo2_600SemiBold: require("@expo-google-fonts/baloo-2/600SemiBold/Baloo2_600SemiBold.ttf"),
  Baloo2_700Bold: require("@expo-google-fonts/baloo-2/700Bold/Baloo2_700Bold.ttf"),
  Nunito_400Regular: require("@expo-google-fonts/nunito/400Regular/Nunito_400Regular.ttf"),
  Nunito_600SemiBold: require("@expo-google-fonts/nunito/600SemiBold/Nunito_600SemiBold.ttf"),
  Nunito_700Bold: require("@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf"),
  Nunito_800ExtraBold: require("@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf"),
};

export const shadow = (color: string) => ({
  shadowColor: color,
  shadowOpacity: 0.18,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 6,
});

import { useMemo } from "react";
import { Linking, Platform, Text, type TextStyle, type ViewStyle } from "react-native";
import Markdown, { type RenderRules } from "react-native-markdown-display";
import type { Palette } from "../theme";
import { fonts, radius, space } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { CodeBlock } from "./CodeBlock";

const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

function buildStyles(colors: Palette) {
  const heading: TextStyle = {
    color: colors.text,
    fontFamily: fonts.display,
    marginTop: space.md,
    marginBottom: 6,
  };
  return {
    body: {
      color: colors.text,
      fontSize: 15.5,
      lineHeight: 24,
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 10,
      flexWrap: "wrap",
    },
    heading1: { ...heading, fontSize: 25, lineHeight: 32 },
    heading2: { ...heading, fontSize: 21, lineHeight: 28 },
    heading3: { ...heading, fontSize: 18.5, lineHeight: 25 },
    heading4: { ...heading, fontSize: 16.5, lineHeight: 23 },
    heading5: { ...heading, fontSize: 15.5, lineHeight: 22 },
    heading6: { ...heading, fontSize: 14.5, lineHeight: 21, color: colors.textSecondary },
    strong: { fontWeight: "700" as const, color: colors.text },
    em: { fontStyle: "italic" as const },
    link: { color: colors.accentDeep, textDecorationLine: "underline" as const },
    blockquote: {
      backgroundColor: colors.surfaceAlt,
      borderLeftWidth: 3,
      borderLeftColor: colors.accent,
      borderTopRightRadius: radius.sm,
      borderBottomRightRadius: radius.sm,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      marginVertical: space.sm,
    },
    code_inline: {
      backgroundColor: colors.surfaceAlt,
      color: colors.accentDeep,
      fontFamily: mono,
      fontSize: 13,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 6,
      borderWidth: 0,
    },
    fence: {
      backgroundColor: colors.codeBg,
      color: colors.codeText,
      fontFamily: mono,
      fontSize: 12.5,
      borderRadius: radius.md,
      padding: space.md,
      marginVertical: space.sm,
    },
    bullet_list: { marginVertical: 2 },
    ordered_list: { marginVertical: 2 },
    list_item: { marginVertical: 3, flexDirection: "row" as const },
    bullet_list_icon: { color: colors.accent, marginRight: 8, fontSize: 18 },
    ordered_list_icon: { color: colors.accentDeep, marginRight: 8, fontFamily: fonts.latin },
    hr: { backgroundColor: colors.border, height: 1, marginVertical: space.lg },
    table: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      marginVertical: space.sm,
    },
    thead: { backgroundColor: colors.surfaceAlt },
    th: { padding: 8, color: colors.text, fontWeight: "700" as const },
    td: { padding: 8, color: colors.text },
    tr: { borderBottomWidth: 1, borderColor: colors.border },
    image: { borderRadius: radius.sm, marginVertical: space.sm },
    text: { color: colors.text },
    hardbreak: { height: 4 } as ViewStyle,
    softbreak: {},
  } as Record<string, any>;
}

export function MarkdownMessage({ content }: { content: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => buildStyles(colors), [colors]);

  const rules = useMemo<RenderRules>(
    () => ({
      fence: (node) => {
        const language = ((node as any).sourceInfo ?? "").trim().split(/\s+/)[0] ?? "";
        return <CodeBlock key={node.key} code={node.content} language={language} />;
      },
      link: (node, children, _parents, _styles, onLinkPress) => {
        const url = node.attributes?.href ?? "";
        return (
          <MarkdownLink key={node.key} url={url} onLinkPress={onLinkPress}>
            {children}
          </MarkdownLink>
        );
      },
    }),
    [],
  );

  const openLink = (url: string) => {
    if (!url) return false;
    Linking.openURL(url).catch(() => {});
    return false;
  };

  return (
    <Markdown style={styles} rules={rules} onLinkPress={openLink} mergeStyle>
      {content}
    </Markdown>
  );
}

function MarkdownLink({
  url,
  onLinkPress,
  children,
}: {
  url: string;
  onLinkPress?: (url: string) => boolean;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Text
      style={{ color: colors.accentDeep, textDecorationLine: "underline" }}
      onPress={() => onLinkPress?.(url)}
      suppressHighlighting
    >
      {children}
    </Text>
  );
}

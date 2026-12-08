import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { fonts, radius, space } from "../theme";
import { useTheme } from "../theme/ThemeProvider";

const CODE_COLORS = {
  plain: "#F6EAE5",
  keyword: "#FF9DB0",
  string: "#9BE3C2",
  number: "#F5C489",
  comment: "#98808B",
  fn: "#C9B3FF",
  punct: "#C6ADB3",
};

const KEYWORDS = new Set([
  "abstract","any","as","async","await","break","case","catch","class","const","constructor","continue","debugger","declare","default","delete","do","else","enum","export","extends","false","finally","for","from","function","get","if","implements","import","in","infer","instanceof","interface","is","keyof","let","namespace","new","null","of","package","private","protected","public","readonly","return","satisfies","set","static","super","switch","this","throw","true","try","type","typeof","undefined","var","void","while","with","yield",
  "def","elif","except","global","lambda","nonlocal","not","or","and","pass","raise","None","True","False","print","self",
  "fn","mut","pub","use","mod","struct","impl","trait","match","loop","unsafe","where","crate","dyn","ref","move",
  "func","go","chan","defer","map","range","select","struct","var","fallthrough",
  "SELECT","FROM","WHERE","INSERT","UPDATE","DELETE","CREATE","TABLE","JOIN","GROUP","ORDER","BY","LIMIT","AND","OR","NOT","NULL",
  "echo","then","fi","done","esac","export","local","source","sudo","cd","ls","cat","grep","curl","mkdir","rm","cp","mv","git","npm","npx","bun","node","python",
]);

function tokenPattern(includeHashComment: boolean) {
  const comment = includeHashComment
    ? String.raw`\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*`
    : String.raw`\/\*[\s\S]*?\*\/|\/\/[^\n]*`;
  return new RegExp(
    String.raw`(${comment})|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|` +
      "`(?:\\\\.|[^`\\\\])*`" +
      String.raw`)|(\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$-]*)|([{}()[\];,.<>=+\-*/%!&|:?~^@]+)|(\s+)|(.)`,
    "g",
  );
}

type Token = { text: string; color: string; italic?: boolean };

function tokenize(code: string, language: string): Token[] {
  const hashLangs = ["py","python","sh","bash","shell","zsh","yaml","yml","rb","ruby","toml","ps1","powershell","r","perl"];
  const pattern = tokenPattern(hashLangs.includes(language.toLowerCase()));
  const tokens: Token[] = [];
  let match: RegExpExecArray | null;
  pattern.lastIndex = 0;
  while ((match = pattern.exec(code))) {
    const [, comment, str, num, fn, word, punct, ws, other] = match;
    if (comment !== undefined) {
      tokens.push({ text: comment, color: CODE_COLORS.comment, italic: true });
    } else if (str !== undefined) {
      tokens.push({ text: str, color: CODE_COLORS.string });
    } else if (num !== undefined) {
      tokens.push({ text: num, color: CODE_COLORS.number });
    } else if (fn !== undefined) {
      tokens.push({ text: fn, color: KEYWORDS.has(fn) ? CODE_COLORS.keyword : CODE_COLORS.fn });
    } else if (word !== undefined) {
      tokens.push({ text: word, color: KEYWORDS.has(word) ? CODE_COLORS.keyword : CODE_COLORS.plain });
    } else if (punct !== undefined) {
      tokens.push({ text: punct, color: CODE_COLORS.punct });
    } else if (ws !== undefined) {
      tokens.push({ text: ws, color: CODE_COLORS.plain });
    } else if (other !== undefined) {
      tokens.push({ text: other, color: CODE_COLORS.plain });
    }
    if (match.index === pattern.lastIndex) pattern.lastIndex += 1;
  }
  return tokens;
}

export function CodeBlock({ code, language }: { code: string; language: string }) {
  const { colors } = useTheme();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trimmed = code.replace(/\n$/, "");
  const tokens = useMemo(
    () => (trimmed.length <= 10_000 ? tokenize(trimmed, language) : null),
    [trimmed, language],
  );

  const copy = async () => {
    await Clipboard.setStringAsync(trimmed);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View
      style={{
        borderRadius: radius.md,
        overflow: "hidden",
        backgroundColor: colors.codeBg,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.08)",
        marginVertical: space.sm,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: space.md,
          paddingVertical: 8,
          backgroundColor: colors.codeHeader,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: "rgba(255,255,255,0.08)",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 4 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#FF8FA8" }} />
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#F5C489" }} />
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#9BE3C2" }} />
          </View>
          <Text
            style={{
              marginLeft: 4,
              color: "#C9B0B7",
              fontFamily: fonts.latinMedium,
              fontSize: 11,
              letterSpacing: 0.6,
              textTransform: "uppercase",
            }}
          >
            {language || "code"}
          </Text>
        </View>
        <Pressable
          onPress={copy}
          hitSlop={8}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Ionicons name={copied ? "checkmark" : "copy-outline"} size={13} color={copied ? "#9BE3C2" : "#C9B0B7"} />
          <Text style={{ color: copied ? "#9BE3C2" : "#C9B0B7", fontFamily: fonts.latinMedium, fontSize: 11 }}>
            {copied ? "已复制" : "复制"}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 340 }}
        contentContainerStyle={{ minWidth: "100%" }}
      >
        <ScrollView
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: space.md }}
        >
          <Text
            selectable
            style={{
              color: CODE_COLORS.plain,
              fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
              fontSize: 12.5,
              lineHeight: 20,
            }}
          >
            {tokens
              ? tokens.map((token, index) => (
                  <Text
                    key={`${index}-${token.text.length}`}
                    style={{ color: token.color, fontStyle: token.italic ? "italic" : "normal" }}
                  >
                    {token.text}
                  </Text>
                ))
              : trimmed}
          </Text>
        </ScrollView>
      </ScrollView>
    </View>
  );
}

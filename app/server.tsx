import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Card, Chip, IconButton, SquishyButton, hapticSuccess } from "../src/components/ui";
import { hostLabel, normalizeServerUrl } from "../src/lib/opencode";
import { loadSecret } from "../src/lib/storage";
import { useApp, type TestResult } from "../src/store/AppProvider";
import { fonts, radius, space } from "../src/theme";
import { useTheme } from "../src/theme/ThemeProvider";

export default function ServerScreen() {
  const { colors } = useTheme();
  const app = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const editId = typeof params.id === "string" ? params.id : undefined;
  const existing = useMemo(() => app.servers.find((item) => item.id === editId), [app.servers, editId]);

  const [name, setName] = useState(existing?.name ?? "");
  const [url, setUrl] = useState(existing?.url ?? "");
  const [username, setUsername] = useState(existing?.username || "opencode");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);

  useEffect(() => {
    if (!existing) return;
    let alive = true;
    loadSecret(existing.id).then((value) => {
      if (alive) setPassword(value);
    });
    return () => {
      alive = false;
    };
  }, [existing]);

  const normalized = normalizeServerUrl(url);
  const preview = normalized && existing?.url !== normalized ? normalized : "";

  const runTest = async () => {
    if (!normalized) {
      Alert.alert("先填服务器地址", "例如 192.168.1.8:4096，或者 Tailscale 的 100.x.x.x:4096。");
      return;
    }
    setTesting(true);
    setResult(null);
    const outcome = await app.testConnection(normalized, username, password);
    setResult(outcome);
    setTesting(false);
    if (outcome.ok) hapticSuccess();
  };

  const save = async () => {
    if (!normalized) {
      Alert.alert("先填服务器地址", "例如 192.168.1.8:4096。");
      return;
    }
    setSaving(true);
    try {
      await app.saveServer({
        id: editId,
        name,
        url: normalized,
        username,
        password,
      });
      hapticSuccess();
      router.back();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setResult({ ok: false, latencyMs: 0, providers: 0, models: 0, projects: 0, error: message });
      Alert.alert("保存失败", message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        style={{
          paddingTop: insets.top + 6,
          paddingHorizontal: space.md,
          paddingBottom: space.sm,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <IconButton icon="close" onPress={() => router.back()} accessibilityLabel="关闭" size={40} />
        <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>
          {editId ? "编辑服务器" : "添加服务器"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={{
            fontFamily: fonts.latinRegular,
            fontSize: 12.5,
            lineHeight: 19,
            color: colors.textSecondary,
            marginBottom: space.md,
          }}
        >
          小莓不会把对话发到别处，只连接你电脑上的 OpenCode Server。
        </Text>

        <Card padding={space.md}>
          <Field
            icon="text-outline"
            label="显示名称（可选）"
            value={name}
            onChangeText={setName}
            placeholder="我的电脑"
            autoCapitalize="none"
          />
          <View style={{ height: 10 }} />
          <Field
            icon="link-outline"
            label="服务器地址"
            value={url}
            onChangeText={setUrl}
            placeholder="192.168.1.8:4096"
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {preview ? (
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, color: colors.textMuted, marginTop: 5 }}>
              将连接 {preview}
            </Text>
          ) : null}
          <View style={{ height: 10 }} />
          <Field
            icon="lock-closed-outline"
            label="访问密码"
            value={password}
            onChangeText={setPassword}
            placeholder={editId ? "留空表示不设置密码" : "启动 Server 时设置的密码"}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            right={
              <Pressable onPress={() => setShowPassword((value) => !value)} hitSlop={8}>
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={17}
                  color={colors.textMuted}
                />
              </Pressable>
            }
          />

          <Pressable
            onPress={() => setAdvanced((value) => !value)}
            style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: space.sm }}
          >
            <Ionicons name={advanced ? "chevron-down" : "chevron-forward"} size={13} color={colors.textMuted} />
            <Text style={{ fontFamily: fonts.latinMedium, fontSize: 11, color: colors.textMuted }}>
              高级认证
            </Text>
          </Pressable>
          {advanced ? (
            <View style={{ marginTop: 8 }}>
              <Field
                icon="person-outline"
                label="用户名"
                value={username}
                onChangeText={setUsername}
                placeholder="opencode"
                autoCapitalize="none"
              />
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, color: colors.textMuted, marginTop: 5 }}>
                OpenCode Server 的 Basic Auth 用户名默认是 opencode。
              </Text>
            </View>
          ) : null}
        </Card>

        {result ? (
          <View
            style={{
              marginTop: space.md,
              padding: space.md,
              borderRadius: radius.md,
              backgroundColor: result.ok ? colors.mintSoft : colors.dangerSoft,
              borderWidth: 1,
              borderColor: result.ok ? colors.mint + "55" : colors.danger + "55",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons
                name={result.ok ? "checkmark-circle" : "alert-circle"}
                size={16}
                color={result.ok ? colors.mint : colors.danger}
              />
              <Text style={{ fontFamily: fonts.latin, fontSize: 13, color: result.ok ? colors.mint : colors.danger }}>
                {result.ok ? "连接成功" : "连接失败"}
              </Text>
            </View>
            <Text
              style={{
                fontFamily: fonts.latinRegular,
                fontSize: 11.5,
                lineHeight: 17,
                color: result.ok ? colors.textSecondary : colors.danger,
                marginTop: 4,
              }}
            >
              {result.ok
                ? `${result.providers} 个供应商 · ${result.models} 个模型 · ${result.projects} 个项目 · ${result.latencyMs} ms`
                : result.error}
            </Text>
          </View>
        ) : null}

        <View style={{ flexDirection: "row", gap: 8, marginTop: space.md }}>
          <SquishyButton
            label={testing ? "测试中…" : "测试连接"}
            icon="pulse-outline"
            variant="secondary"
            loading={testing}
            onPress={runTest}
          />
          <SquishyButton label="保存并使用" icon="checkmark" loading={saving} onPress={save} />
        </View>

        <View style={{ flexDirection: "row", gap: 7, marginTop: space.md, flexWrap: "wrap" }}>
          <Chip
            icon="copy-outline"
            label="复制启动命令"
            onPress={async () => {
              await Clipboard.setStringAsync(
                '$env:OPENCODE_SERVER_PASSWORD="你的密码"; opencode serve --hostname 0.0.0.0 --port 4096',
              );
              hapticSuccess();
              Alert.alert("已复制", "在电脑的 PowerShell 里运行，并把密码换成你自己的。");
            }}
          />
          <Chip
            icon="wifi-outline"
            label="查电脑局域网 IP"
            onPress={() => {
              Clipboard.setStringAsync("ipconfig").catch(() => {});
              Alert.alert("已复制 ipconfig", "在电脑上运行，找无线局域网适配器的 IPv4 地址。");
            }}
          />
        </View>

        <View style={{ marginTop: space.xl }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.text, marginBottom: 7 }}>
            连接小贴士
          </Text>
          <Tip text="手机和电脑要在同一个 Wi-Fi。地址填电脑的局域网 IP，例如 192.168.1.8:4096。" />
          <Tip text="不要填 localhost 或 127.0.0.1，那是电脑自己的地址，手机访问不到。" />
          <Tip text="强烈建议设置 OPENCODE_SERVER_PASSWORD，避免同一网络里的人乱用你的电脑。" />
          <Tip text="不在同一网络时用 Tailscale：电脑和手机都登录 Tailscale，再填电脑的 100.x.x.x 地址。不要直接映射到公网。" />
          <Tip text="连不上时先在电脑浏览器打开 http://127.0.0.1:4096/app 确认 Server 活着，再检查 Windows 防火墙的专用网络权限。" />
        </View>

        {existing ? (
          <View style={{ marginTop: space.xl }}>
            <SquishyButton
              label="删除这个服务器"
              icon="trash-outline"
              variant="danger"
              fullWidth
              onPress={() =>
                Alert.alert("删除服务器？", hostLabel(existing.url), [
                  { text: "取消", style: "cancel" },
                  {
                    text: "删除",
                    style: "destructive",
                    onPress: async () => {
                      await app.removeServer(existing.id);
                      hapticSuccess();
                      router.back();
                    },
                  },
                ])
              }
            />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  icon,
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  autoCorrect,
  right,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "url";
  autoCapitalize?: "none" | "sentences";
  autoCorrect?: boolean;
  right?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <Text
        style={{
          fontFamily: fonts.latinMedium,
          fontSize: 10,
          letterSpacing: 0.8,
          color: colors.textMuted,
          marginBottom: 4,
          marginLeft: 2,
          textTransform: "uppercase",
        }}
      >
        {label}
      </Text>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: 10,
        }}
      >
        <Ionicons name={icon} size={15} color={colors.textMuted} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          style={{ flex: 1, height: 44, color: colors.text, fontFamily: fonts.latinMedium, fontSize: 13.5 }}
          selectionColor={colors.accent}
        />
        {right}
      </View>
    </View>
  );
}

function Tip({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 7, marginBottom: 7 }}>
      <Text style={{ color: colors.accent, fontSize: 13, lineHeight: 18 }}>•</Text>
      <Text style={{ flex: 1, fontFamily: fonts.latinRegular, fontSize: 11.5, lineHeight: 18, color: colors.textSecondary }}>
        {text}
      </Text>
    </View>
  );
}

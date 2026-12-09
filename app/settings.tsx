import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ModelPill, ModelSheet } from "../src/components/ModelSheet";
import { IkemenMascot } from "../src/components/IkemenMascot";
import {
  Card,
  Chip,
  Dot,
  IconButton,
  SectionLabel,
  Sheet,
  SquishyButton,
  hapticLight,
  hapticSuccess,
} from "../src/components/ui";
import { loadNotificationPreference, setNotificationsEnabled } from "../src/lib/notifications";
import {
  AUTO_PING_DEFAULT,
  AUTO_PING_INTERVALS,
  loadAutoPingConfig,
  nextAutoPingAt,
  setAutoPing,
  type AutoPingConfig,
} from "../src/lib/autoPing";
import { hostLabel, prettyModelName, providerName } from "../src/lib/opencode";
import { loadSecret } from "../src/lib/storage";
import { useApp } from "../src/store/AppProvider";
import { fonts, radius, space } from "../src/theme";
import { useTheme } from "../src/theme/ThemeProvider";

export default function SettingsScreen() {
  const { colors, scheme, mode, setMode, toggleScheme } = useTheme();
  const app = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [modelOpen, setModelOpen] = useState(false);
  const [menuServerId, setMenuServerId] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [notifyOn, setNotifyOn] = useState(false);
  const [ping, setPing] = useState<AutoPingConfig>(AUTO_PING_DEFAULT);
  const [nextPingAt, setNextPingAt] = useState<number | null>(null);

  useEffect(() => {
    void loadNotificationPreference().then(setNotifyOn);
    void loadAutoPingConfig().then((config) => {
      setPing(config);
      if (config.enabled) void nextAutoPingAt().then(setNextPingAt);
    });
  }, []);

  const toggleAutoPing = async (next: boolean) => {
    const config = { ...ping, enabled: next };
    const ok = await setAutoPing(config);
    if (!ok) {
      Alert.alert("通知权限没开", "请在系统设置里允许阿澈发送通知，再回来打开。");
      return;
    }
    hapticSuccess();
    setPing(config);
    setNextPingAt(await nextAutoPingAt());
  };

  const changePingInterval = async (minutes: number) => {
    const config = { ...ping, intervalMinutes: minutes };
    setPing(config);
    await setAutoPing(config);
    setNextPingAt(await nextAutoPingAt());
  };

  const connected = app.connection === "connected";
  const statusColor = connected
    ? colors.mint
    : app.connection === "error"
      ? colors.danger
      : app.connection === "connecting" || app.connection === "reconnecting"
        ? colors.caramel
        : colors.textMuted;

  const testActive = async () => {
    if (!app.activeServer) return;
    setTesting(true);
    const secret = await loadSecret(app.activeServer.id);
    const result = await app.testConnection(app.activeServer.url, app.activeServer.username, secret);
    setTesting(false);
    if (result.ok) {
      hapticSuccess();
      Alert.alert(
        "连接成功",
        `${result.providers} 个供应商 · ${result.models} 个模型 · ${result.projects} 个项目\n耗时 ${result.latencyMs} ms`,
      );
      void app.refreshAll();
    } else {
      Alert.alert("连接失败", result.error ?? "请检查地址、密码和防火墙。");
    }
  };

  const removeServer = (id: string) => {
    const server = app.servers.find((item) => item.id === id);
    setMenuServerId(null);
    Alert.alert("删除这个服务器？", server ? `${server.name} · ${hostLabel(server.url)}` : "", [
      { text: "取消", style: "cancel" },
      {
        text: "删除",
        style: "destructive",
        onPress: async () => {
          await app.removeServer(id);
          hapticSuccess();
        },
      },
    ]);
  };

  const copy = async (text: string, message: string) => {
    await Clipboard.setStringAsync(text);
    hapticSuccess();
    Alert.alert("已复制", message);
  };

  const toggleNotify = async (next: boolean) => {
    const ok = await setNotificationsEnabled(next);
    if (next && !ok) {
      Alert.alert("没有拿到通知权限", "请在系统设置里允许阿澈发送通知。", [
        { text: "知道了", style: "cancel" },
        { text: "打开设置", onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    setNotifyOn(next);
    hapticSuccess();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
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
        <IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="返回" size={40} />
        <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>设置</Text>
        <IconButton
          icon={scheme === "dark" ? "sunny-outline" : "moon-outline"}
          onPress={toggleScheme}
          accessibilityLabel="切换主题"
          size={40}
        />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <SectionLabel style={{ marginTop: space.md }}>服务器</SectionLabel>

        {!app.servers.length ? (
          <Card padding={space.lg}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <IkemenMascot size={64} float={false} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.text }}>
                  还没有连接电脑
                </Text>
                <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12, lineHeight: 18, color: colors.textSecondary, marginTop: 2 }}>
                  添加你电脑上的 OpenCode Server 就可以开始聊天。
                </Text>
              </View>
            </View>
            <View style={{ marginTop: space.md }}>
              <SquishyButton
                label="添加服务器"
                icon="add"
                fullWidth
                onPress={() => router.push("/server")}
              />
            </View>
          </Card>
        ) : (
          <View style={{ gap: 8 }}>
            {app.servers.map((server) => {
              const active = app.activeServer?.id === server.id;
              return (
                <Pressable
                  key={server.id}
                  onPress={() => {
                    hapticLight();
                    void app.selectServer(server.id);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    padding: 12,
                    borderRadius: radius.md,
                    borderWidth: 1.5,
                    borderColor: active ? colors.accent : colors.border,
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      backgroundColor: active ? colors.surface : colors.surfaceAlt,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name="laptop-outline"
                      size={18}
                      color={active ? colors.accentDeep : colors.textSecondary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={{ fontFamily: fonts.latin, fontSize: 13.5, color: colors.text }}>
                        {server.name}
                      </Text>
                      {active ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                          <Dot color={statusColor} size={6} pulse={app.connection === "connecting"} />
                          <Text style={{ fontFamily: fonts.latinMedium, fontSize: 9.5, color: statusColor }}>
                            {connected ? "使用中" : "当前"}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, color: colors.textMuted, marginTop: 1 }}
                    >
                      {hostLabel(server.url)}
                    </Text>
                  </View>
                  <IconButton
                    icon="ellipsis-horizontal"
                    onPress={() => setMenuServerId(server.id)}
                    accessibilityLabel="服务器操作"
                    size={30}
                  />
                </Pressable>
              );
            })}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
              <SquishyButton
                label="添加服务器"
                icon="add"
                variant="secondary"
                onPress={() => router.push("/server")}
              />
              <SquishyButton
                label={testing ? "测试中…" : "测试连接"}
                icon="pulse-outline"
                loading={testing}
                onPress={testActive}
              />
            </View>
          </View>
        )}

        {app.connectionError ? (
          <View
            style={{
              marginTop: space.sm,
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 7,
              backgroundColor: colors.dangerSoft,
              padding: 10,
              borderRadius: radius.sm,
            }}
          >
            <Ionicons name="alert-circle-outline" size={15} color={colors.danger} style={{ marginTop: 1 }} />
            <Text style={{ flex: 1, fontFamily: fonts.latinRegular, fontSize: 11.5, lineHeight: 17, color: colors.danger }}>
              {app.connectionError}
            </Text>
            <Pressable onPress={() => void app.refreshAll()} hitSlop={8}>
              <Text style={{ fontFamily: fonts.latin, fontSize: 11, color: colors.danger }}>重试</Text>
            </Pressable>
          </View>
        ) : null}

        <SectionLabel style={{ marginTop: space.xl }}>模型</SectionLabel>
        <Card padding={space.md}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.text }}>
                {app.currentModel ? prettyModelName(app.currentModel.model) : "还没有读取模型"}
              </Text>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, color: colors.textMuted, marginTop: 1 }}>
                {app.currentModel
                  ? `${providerName(app.currentModel.provider)} · ${app.currentModel.modelID}`
                  : "连接成功后会自动读取你电脑上的可用模型"}
              </Text>
            </View>
            <ModelPill onPress={() => setModelOpen(true)} compact />
          </View>
          <View style={{ flexDirection: "row", gap: 7, marginTop: space.sm, flexWrap: "wrap" }}>
            <Chip
              label={app.currentModel && app.currentModel.model.cost.input === 0 ? "免费模型" : "计费模型"}
              tone={app.currentModel && app.currentModel.model.cost.input === 0 ? "mint" : "caramel"}
              icon="pricetag-outline"
            />
            {app.currentModel?.model.capabilities.toolcall ? (
              <Chip label="支持工具调用" tone="accent" icon="construct-outline" />
            ) : null}
            <Chip
              label={app.modelsLoading ? "刷新中…" : "刷新模型"}
              icon="refresh-outline"
              onPress={() => void app.refreshProviders()}
            />
          </View>
        </Card>

        <SectionLabel style={{ marginTop: space.xl }}>联网搜索</SectionLabel>
        <Card padding={space.md}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: colors.mintSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="globe-outline" size={18} color={colors.mint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.latin, fontSize: 13.5, color: colors.text }}>
                由 OpenCode 的 websearch 工具执行
              </Text>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11, lineHeight: 16, color: colors.textSecondary, marginTop: 1 }}>
                阿澈只展示真实搜索状态和来源链接，不会伪造结果。
              </Text>
            </View>
          </View>
          <View style={{ marginTop: space.sm, gap: 6 }}>
            <SettingLine
              label="需要给 OpenCode 配置一个搜索服务，例如 Exa / Tavily / Firecrawl。"
            />
            <SettingLine label="在电脑上设置环境变量后重启 opencode serve，或在 TUI 里用 /connect 选择。" />
          </View>
          <View style={{ flexDirection: "row", gap: 7, marginTop: space.sm, flexWrap: "wrap" }}>
            <Chip
              label="复制 Tavily 配置"
              icon="copy-outline"
              tone="mint"
              onPress={() =>
                copy(
                  '$env:TAVILY_API_KEY="你的Key"; opencode serve --hostname 0.0.0.0 --port 4096',
                  "把里面的 Key 换成你的 Tavily Key，再在电脑上运行。",
                )
              }
            />
            <Chip
              label="查看搜索文档"
              icon="book-outline"
              onPress={() => {
                Linking.openURL("https://opencode.ai/docs/websearch/").catch(() => {});
              }}
            />
          </View>
        </Card>

        <SectionLabel style={{ marginTop: space.xl }}>项目</SectionLabel>
        <Card padding={space.md}>
          {app.projects.length ? (
            <View style={{ gap: 8 }}>
              {app.projects.map((project) => (
                <View key={project.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name="folder-outline" size={15} color={colors.accentDeep} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.latinMedium, fontSize: 12.5, color: colors.text }}>
                      {project.worktree.split(/[\\/]+/).filter(Boolean).pop() ?? project.worktree}
                    </Text>
                    <Text numberOfLines={1} style={{ fontFamily: fonts.latinRegular, fontSize: 10, color: colors.textMuted }}>
                      {project.worktree}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12, color: colors.textMuted }}>
              连接成功后这里会列出电脑上的 OpenCode 项目。
            </Text>
          )}
          <View style={{ flexDirection: "row", gap: 7, marginTop: space.sm }}>
            <Chip label="刷新项目" icon="refresh-outline" onPress={() => void app.refreshProjects()} />
            <Chip label={`${app.sessions.length} 个会话`} icon="chatbubbles-outline" />
          </View>
        </Card>

        <SectionLabel style={{ marginTop: space.xl }}>外观</SectionLabel>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <ThemeOption
            label="奶油玫瑰"
            hint="浅色"
            swatch={["#FFF7F0", "#F2708A"]}
            active={mode === "light"}
            onPress={() => setMode("light")}
          />
          <ThemeOption
            label="酒红可可"
            hint="深色"
            swatch={["#1E161B", "#FF8DA1"]}
            active={mode === "dark"}
            onPress={() => setMode("dark")}
          />
          <ThemeOption
            label="跟随系统"
            hint="自动"
            swatch={["#FFF7F0", "#241A20"]}
            active={mode === "system"}
            onPress={() => setMode("system")}
          />
        </View>

        <SectionLabel style={{ marginTop: space.xl }}>阿澈的台词</SectionLabel>
        <Card padding={space.md}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: colors.lavenderSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.lavender} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.latin, fontSize: 13.5, color: colors.text }}>
                界面文案由阿澈自己写
              </Text>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11, lineHeight: 16, color: colors.textSecondary, marginTop: 1 }}>
                首页问候、空聊天页、推荐话题和等待台词，都是连接电脑后由模型生成，缓存在手机上，不用每次重写。
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 7, marginTop: space.sm, flexWrap: "wrap" }}>
            <Chip
              label={app.client ? "换一批台词" : "先连接电脑"}
              icon="refresh-outline"
              tone="accent"
              onPress={() => {
                if (!app.client) {
                  Alert.alert("还没连接电脑", "连接 OpenCode Server 后才能让阿澈写新台词。");
                  return;
                }
                hapticSuccess();
                void app.refreshUiCopy();
              }}
            />
          </View>
        </Card>

        <SectionLabel style={{ marginTop: space.xl }}>后台提醒</SectionLabel>
        <Card padding={space.md}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: colors.mintSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="notifications-outline" size={18} color={colors.mint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.latin, fontSize: 13.5, color: colors.text }}>
                阿澈回复好了就提醒我
              </Text>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11, lineHeight: 16, color: colors.textSecondary, marginTop: 1 }}>
                App 切到后台时，回复完成、需要授权或出错都会发一条通知，点通知直接回到对应对话。
              </Text>
            </View>
            <Switch
              value={notifyOn}
              onValueChange={(next) => void toggleNotify(next)}
              trackColor={{ false: colors.surfaceAlt, true: colors.accentSoft }}
              thumbColor={notifyOn ? colors.accent : colors.surface}
            />
          </View>
          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, lineHeight: 16, color: colors.textMuted, marginTop: 8 }}>
            手机系统可能会冻结后台进程，所以通知不保证 100% 送达。
          </Text>
        </Card>

        <SectionLabel style={{ marginTop: space.xl }}>阿澈想主动说话</SectionLabel>
        <Card padding={space.md}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: colors.accentSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="chatbubbles-outline" size={18} color={colors.accentDeep} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.latin, fontSize: 13.5, color: colors.text }}>
                让阿澈主动来找我
              </Text>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11, lineHeight: 16, color: colors.textSecondary, marginTop: 1 }}>
                开启后，阿澈会按间隔发一条通知，傲娇地提醒你喝水、休息、早点睡。不用连电脑也能定时触发。
              </Text>
            </View>
            <Switch
              value={ping.enabled}
              onValueChange={(next) => void toggleAutoPing(next)}
              trackColor={{ false: colors.surfaceAlt, true: colors.accentSoft }}
              thumbColor={ping.enabled ? colors.accent : colors.surface}
            />
          </View>

          {ping.enabled ? (
            <>
              <View style={{ flexDirection: "row", gap: 7, marginTop: space.sm, flexWrap: "wrap" }}>
                {AUTO_PING_INTERVALS.map((option) => (
                  <Chip
                    key={option.minutes}
                    label={option.label}
                    tone="accent"
                    active={ping.intervalMinutes === option.minutes}
                    onPress={() => void changePingInterval(option.minutes)}
                  />
                ))}
              </View>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, lineHeight: 16, color: colors.textMuted, marginTop: 8 }}>
                {nextPingAt
                  ? `下一条大约在 ${formatClock(nextPingAt)}`
                  : "正在安排下一条…"}
              </Text>
            </>
          ) : null}

          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, lineHeight: 16, color: colors.textMuted, marginTop: 8 }}>
            手机省电策略可能让通知延后；把阿澈加入电池优化白名单会更准时。
          </Text>
        </Card>

        <SectionLabel style={{ marginTop: space.xl }}>不在同一个 Wi-Fi？</SectionLabel>
        <Card padding={space.md}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                backgroundColor: colors.lavenderSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.lavender} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.latin, fontSize: 13.5, color: colors.text }}>
                用 Tailscale 组一个私有网络
              </Text>
              <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11, lineHeight: 16, color: colors.textSecondary, marginTop: 1 }}>
                电脑和手机都装上 Tailscale，然后在服务器地址里填电脑的 100.x.x.x Tailscale IP。
                不要把 OpenCode 直接暴露到公网。
              </Text>
            </View>
          </View>
        </Card>

        <SectionLabel style={{ marginTop: space.xl }}>电脑端启动命令</SectionLabel>
        <Card padding={space.md}>
          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11.5, lineHeight: 17, color: colors.textSecondary }}>
            在电脑的 PowerShell 里运行，密码可自定义。改完密码记得回到阿澈更新服务器密码。
          </Text>
          <CodeLine
            code={'$env:OPENCODE_SERVER_PASSWORD="你的密码"; opencode serve --hostname 0.0.0.0 --port 4096'}
            onCopy={() => copy('$env:OPENCODE_SERVER_PASSWORD="你的密码"; opencode serve --hostname 0.0.0.0 --port 4096', "在电脑 PowerShell 中粘贴并替换密码。")}
          />
          <CodeLine code="ipconfig" onCopy={() => copy("ipconfig", "在电脑上运行，查看无线局域网适配器的 IPv4 地址。")} />
          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, lineHeight: 16, color: colors.textMuted, marginTop: 6 }}>
            如果手机连不上，请在 Windows 防火墙里允许专用网络访问 4096 端口。
          </Text>
        </Card>

        <View style={{ alignItems: "center", marginTop: space.xxl }}>
          <IkemenMascot size={80} />
          <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.text, marginTop: space.sm }}>
            阿澈 v{Constants.expoConfig?.version ?? "1.0.0"}
          </Text>
          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
            Expo + React Native + OpenCode SDK
          </Text>
        </View>
      </ScrollView>

      <ModelSheet visible={modelOpen} onClose={() => setModelOpen(false)} />

      <Sheet
        visible={!!menuServerId}
        onClose={() => setMenuServerId(null)}
        title={app.servers.find((item) => item.id === menuServerId)?.name ?? "服务器"}
      >
        {menuServerId ? (
          <View style={{ gap: 8, paddingBottom: space.sm }}>
            <SquishyButton
              label="编辑地址与密码"
              icon="create-outline"
              fullWidth
              onPress={() => {
                const id = menuServerId;
                setMenuServerId(null);
                router.push({ pathname: "/server", params: { id } });
              }}
            />
            <SquishyButton
              label="设为当前服务器"
              icon="checkmark-circle-outline"
              variant="secondary"
              fullWidth
              onPress={async () => {
                const id = menuServerId;
                setMenuServerId(null);
                await app.selectServer(id);
                hapticSuccess();
              }}
            />
            <SquishyButton
              label="删除服务器"
              icon="trash-outline"
              variant="danger"
              fullWidth
              onPress={() => removeServer(menuServerId)}
            />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

function formatClock(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const hh = `${d.getHours()}`.padStart(2, "0");
  const mm = `${d.getMinutes()}`.padStart(2, "0");
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay ? `${hh}:${mm}` : `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

function SettingLine({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      <Text style={{ color: colors.accent, fontSize: 12, lineHeight: 17 }}>•</Text>
      <Text style={{ flex: 1, fontFamily: fonts.latinRegular, fontSize: 11, lineHeight: 17, color: colors.textSecondary }}>
        {label}
      </Text>
    </View>
  );
}

function CodeLine({ code, onCopy }: { code: string; onCopy: () => void }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        marginTop: 7,
        borderRadius: radius.sm,
        backgroundColor: colors.codeBg,
        paddingHorizontal: 10,
        paddingVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <Text
        numberOfLines={2}
        style={{ flex: 1, fontFamily: "monospace", fontSize: 10, lineHeight: 15, color: colors.codeText }}
      >
        {code}
      </Text>
      <Pressable onPress={onCopy} hitSlop={8}>
        <Ionicons name="copy-outline" size={15} color={colors.mint} />
      </Pressable>
    </View>
  );
}

function ThemeOption({
  label,
  hint,
  swatch,
  active,
  onPress,
}: {
  label: string;
  hint: string;
  swatch: [string, string];
  active: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        hapticLight();
        onPress();
      }}
      style={{
        flex: 1,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: active ? colors.accent : colors.border,
        backgroundColor: active ? colors.accentSoft : colors.surface,
        padding: 9,
      }}
    >
      <View style={{ flexDirection: "row", gap: 4, marginBottom: 6 }}>
        <View style={{ flex: 1, height: 20, borderRadius: 6, backgroundColor: swatch[0], borderWidth: 1, borderColor: colors.border }} />
        <View style={{ width: 14, height: 20, borderRadius: 6, backgroundColor: swatch[1] }} />
      </View>
      <Text style={{ fontFamily: fonts.latin, fontSize: 10.5, color: colors.text }}>{label}</Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: fonts.latinRegular, fontSize: 9, color: colors.textMuted }}>{hint}</Text>
        {active ? <Ionicons name="checkmark-circle" size={12} color={colors.accentDeep} /> : null}
      </View>
    </Pressable>
  );
}

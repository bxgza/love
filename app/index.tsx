import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Session } from "@opencode-ai/sdk/client";
import { dateBucket, hostLabel, projectLabel, relativeTime, sessionTitle } from "../src/lib/opencode";
import { isHiddenSession } from "../src/lib/aiCopy";
import { ModelPill, ModelSheet } from "../src/components/ModelSheet";
import { IkemenMascot } from "../src/components/IkemenMascot";
import {
  Card,
  Chip,
  Dot,
  EmptyState,
  IconButton,
  SectionLabel,
  Sheet,
  SquishyButton,
  hapticLight,
  hapticSuccess,
} from "../src/components/ui";
import { useApp } from "../src/store/AppProvider";
import { fonts, radius, space } from "../src/theme";
import { useTheme } from "../src/theme/ThemeProvider";

export default function HomeScreen() {
  const { colors, scheme, toggleScheme } = useTheme();
  const app = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [modelOpen, setModelOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<{ worktree: string; name: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [menuSession, setMenuSession] = useState<Session | null>(null);

  const { client: activeClient, refreshSessions } = app;

  useFocusEffect(
    useCallback(() => {
      if (activeClient) void refreshSessions();
    }, [activeClient, refreshSessions]),
  );

  const startChat = useCallback(
    (prefill?: string) => {
      hapticLight();
      if (!app.activeServer) {
        router.push("/settings");
        return;
      }
      router.push({
        pathname: "/chat/[id]",
        params: {
          id: "new",
          ...(prefill ? { q: prefill } : {}),
          ...(selectedProject ? { project: selectedProject.worktree } : {}),
        },
      });
    },
    [app.activeServer, router, selectedProject],
  );

  const onRefresh = async () => {
    setRefreshing(true);
    if (app.client) {
      await app.refreshAll();
      void app.refreshUiCopy();
    }
    setRefreshing(false);
  };

  const rootSessions = useMemo(
    () => app.sessions.filter((session) => !session.parentID && !isHiddenSession(session.id, session.title)),
    [app.sessions],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rootSessions;
    return rootSessions.filter((session) => sessionTitle(session).toLowerCase().includes(q));
  }, [rootSessions, query]);

  const groups = useMemo(() => {
    const buckets: Record<string, Session[]> = {};
    for (const session of filtered) {
      const bucket = dateBucket(session.time.updated);
      (buckets[bucket] ??= []).push(session);
    }
    return ["今天", "昨天", "最近 7 天", "更早"]
      .map((title) => ({ title, data: buckets[title] ?? [] }))
      .filter((group) => group.data.length > 0);
  }, [filtered]);

  const hour = new Date().getHours();
  const greeting = hour < 5 ? "夜深了" : hour < 11 ? "早上好" : hour < 14 ? "中午好" : hour < 18 ? "下午好" : "晚上好";
  const now = new Date();
  const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日`;

  const connected = app.connection === "connected";
  const statusColor =
    connected
      ? colors.mint
      : app.connection === "connecting"
        ? colors.caramel
        : app.connection === "reconnecting"
          ? colors.caramel
          : app.connection === "error"
            ? colors.danger
            : colors.textMuted;
  const statusText = !app.activeServer
    ? "还没有连接电脑"
    : connected
      ? `已连接 · ${hostLabel(app.activeServer.url)}`
      : app.connection === "connecting"
        ? "正在连接电脑…"
        : app.connection === "reconnecting"
          ? "连接断开，正在重连…"
          : app.connection === "error"
            ? "连接失败 · 点我检查"
            : "准备连接…";

  const copyServeCommand = async () => {
    await Clipboard.setStringAsync('$env:OPENCODE_SERVER_PASSWORD="你的密码"; opencode serve --hostname 0.0.0.0 --port 4096');
    hapticSuccess();
    Alert.alert("已复制启动命令", "在电脑的 PowerShell 里粘贴并把密码改成你自己的，再回车启动。");
  };

  const removeSession = async (session: Session) => {
    if (!app.client) return;
    setMenuSession(null);
    try {
      await app.client.session.delete({ path: { id: session.id } });
      hapticSuccess();
      await app.refreshSessions();
    } catch {
      Alert.alert("删除失败", "请检查连接后再试一次。");
    }
  };

  const confirmDelete = (session: Session) => {
    Alert.alert("删除这个对话？", "电脑上的会话记录也会一起删除，无法恢复。", [
      { text: "再想想", style: "cancel" },
      { text: "删除", style: "destructive", onPress: () => void removeSession(session) },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 8,
          paddingBottom: insets.bottom + 36,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: space.lg,
            paddingVertical: 4,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: colors.accentSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={{
                  width: 16,
                  height: 18,
                  borderTopLeftRadius: 9,
                  borderTopRightRadius: 9,
                  borderBottomLeftRadius: 6,
                  borderBottomRightRadius: 6,
                  backgroundColor: colors.accent,
                }}
              />
            </View>
            <View>
              <Text style={{ fontFamily: fonts.display, fontSize: 21, color: colors.text, lineHeight: 24 }}>
                阿澈
              </Text>
              <Text
                style={{
                  fontFamily: fonts.latinMedium,
                  fontSize: 8.5,
                  letterSpacing: 1.6,
                  color: colors.textMuted,
                }}
              >
                OPENCODE MOBILE
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 4 }}>
            <IconButton
              icon={scheme === "dark" ? "sunny-outline" : "moon-outline"}
              onPress={toggleScheme}
              accessibilityLabel="切换主题"
              background={colors.surface}
            />
            <IconButton
              icon="settings-outline"
              onPress={() => router.push("/settings")}
              accessibilityLabel="设置"
              background={colors.surface}
            />
          </View>
        </View>

        <View style={{ paddingHorizontal: space.lg, marginTop: space.md }}>
          <LinearGradient
            colors={scheme === "dark" ? ["#3C2531", "#251A21"] : ["#FFE3E9", "#FFF2E9"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: radius.xl,
              padding: 18,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: scheme === "dark" ? colors.border : "#FFD6DD",
            }}
          >
            <View
              style={{
                position: "absolute",
                right: -38,
                top: -42,
                width: 150,
                height: 150,
                borderRadius: 75,
                backgroundColor: colors.accent,
                opacity: 0.12,
              }}
            />
            <View
              style={{
                position: "absolute",
                left: -20,
                bottom: -50,
                width: 120,
                height: 120,
                borderRadius: 60,
                backgroundColor: colors.mint,
                opacity: 0.12,
              }}
            />

            <Pressable onPress={() => router.push("/settings")} hitSlop={6}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  alignSelf: "flex-start",
                  backgroundColor: colors.surface,
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: radius.full,
                  borderWidth: 1,
                  borderColor: colors.border,
                  maxWidth: "82%",
                }}
              >
                <Dot color={statusColor} size={7} pulse={app.connection === "connecting" || app.connection === "reconnecting"} />
                <Text
                  numberOfLines={1}
                  style={{ fontFamily: fonts.latinMedium, fontSize: 10.5, color: colors.textSecondary, flexShrink: 1 }}
                >
                  {statusText}
                </Text>
                <Ionicons name="chevron-forward" size={10} color={colors.textMuted} />
              </View>
            </Pressable>

            <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 10 }}>
              <View style={{ flex: 1, paddingRight: 4 }}>
                <Text style={{ fontFamily: fonts.latin, fontSize: 11, letterSpacing: 0.6, color: colors.textSecondary }}>
                  {greeting} · {dateLabel}
                </Text>
                <Text
                  style={{
                    fontFamily: fonts.display,
                    fontSize: 26,
                    lineHeight: 33,
                    color: colors.text,
                    marginTop: 2,
                  }}
                >
                  {app.uiCopy.homeTitle}
                </Text>
                <Text
                  style={{
                    fontFamily: fonts.latinRegular,
                    fontSize: 11.5,
                    lineHeight: 17,
                    color: colors.textSecondary,
                    marginTop: 5,
                  }}
                >
                  {app.uiCopy.homeBody}
                </Text>
                <View style={{ marginTop: 12 }}>
                  <SquishyButton
                    label="开始新对话"
                    icon="chatbubble-ellipses"
                    onPress={() => startChat()}
                  />
                </View>
              </View>
              <IkemenMascot size={96} style={{ marginRight: -14, marginBottom: -10 }} />
            </View>
          </LinearGradient>
        </View>

        {app.activeServer ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingHorizontal: space.lg,
              marginTop: space.md,
              flexWrap: "wrap",
            }}
          >
            <ModelPill onPress={() => setModelOpen(true)} />
            {app.projects.length ? (
              <Chip
                icon="folder-outline"
                label={selectedProject ? selectedProject.name : "默认位置"}
                onPress={() => setProjectOpen(true)}
              />
            ) : null}
            <IconButton
              icon="refresh-outline"
              size={32}
              onPress={() => {
                void app.refreshAll();
                void app.refreshUiCopy();
              }}
              accessibilityLabel="刷新"
              background={colors.surfaceAlt}
            />
          </View>
        ) : null}

        {!app.activeServer ? (
          <Card style={{ marginHorizontal: space.lg, marginTop: space.md, padding: space.lg }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 13,
                  backgroundColor: colors.accentSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="laptop-outline" size={19} color={colors.accentDeep} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.text }}>
                  先连上你的电脑
                </Text>
                <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11.5, color: colors.textSecondary }}>
                  手机和电脑同一个 Wi-Fi，三步就好
                </Text>
              </View>
            </View>
            <View style={{ marginTop: space.md, gap: 8 }}>
              <Step index={1} text="电脑上运行 opencode serve（允许局域网访问）" />
              <Step index={2} text="在电脑用 ipconfig 查一下局域网 IP" />
              <Step index={3} text="回到阿澈，填入地址和密码并测试连接" />
            </View>
            <View style={{ flexDirection: "row", gap: 8, marginTop: space.md }}>
              <SquishyButton label="去连接" icon="link-outline" onPress={() => router.push("/settings")} />
              <SquishyButton
                label="复制启动命令"
                icon="copy-outline"
                variant="secondary"
                onPress={copyServeCommand}
              />
            </View>
          </Card>
        ) : (
          <View style={{ marginTop: space.xl, paddingHorizontal: space.lg }}>
            <SectionLabel>快速开始</SectionLabel>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
              {app.uiCopy.suggestions.map((prompt) => (
                <Chip
                  key={prompt}
                  label={prompt}
                  icon="sparkles-outline"
                  tone="accent"
                  onPress={() => startChat(prompt)}
                />
              ))}
            </View>
          </View>
        )}

        <View style={{ marginTop: space.xl, paddingHorizontal: space.lg }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: space.sm,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text }}>最近对话</Text>
              {rootSessions.length ? (
                <View
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderRadius: radius.full,
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={{ fontFamily: fonts.latinMedium, fontSize: 10, color: colors.textMuted }}>
                    {rootSessions.length}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: "row", gap: 4 }}>
              <IconButton
                icon={searchOpen ? "close" : "search-outline"}
                onPress={() => {
                  setSearchOpen((open) => !open);
                  setQuery("");
                }}
                accessibilityLabel="搜索会话"
                size={34}
              />
              <IconButton
                icon="create-outline"
                onPress={() => startChat()}
                accessibilityLabel="新建对话"
                size={34}
              />
            </View>
          </View>

          {searchOpen ? (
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
                marginBottom: space.sm,
              }}
            >
              <Ionicons name="search" size={15} color={colors.textMuted} />
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder="搜索历史对话"
                placeholderTextColor={colors.textMuted}
                style={{ flex: 1, height: 40, color: colors.text, fontFamily: fonts.latinMedium, fontSize: 13 }}
              />
            </View>
          ) : null}

          {app.sessionsLoading && !rootSessions.length ? (
            <View style={{ paddingVertical: space.xxl, alignItems: "center" }}>
              <IkemenMascot size={70} mood="sleepy" />
              <Text
                style={{
                  fontFamily: fonts.latinRegular,
                  fontSize: 12.5,
                  color: colors.textSecondary,
                  marginTop: space.sm,
                }}
              >
                正在翻聊天记录…
              </Text>
            </View>
          ) : null}

          {!app.sessionsLoading && !rootSessions.length ? (
            <View style={{ alignItems: "center", paddingVertical: space.xl }}>
              <Text
                style={{
                  fontFamily: fonts.latinRegular,
                  fontSize: 12.5,
                  lineHeight: 19,
                  color: colors.textMuted,
                  textAlign: "center",
                }}
              >
                {app.activeServer
                  ? "还没有历史对话，开始第一句吧。\n电脑端已有的 OpenCode 会话也会出现在这里。"
                  : "连接电脑后，这里会显示你的所有 OpenCode 会话。"}
              </Text>
            </View>
          ) : null}

          {groups.map((group) => (
            <View key={group.title} style={{ marginTop: space.md }}>
              <Text
                style={{
                  fontFamily: fonts.latin,
                  fontSize: 10.5,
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
                  const status = app.sessionStatus[session.id];
                  const busy = status?.type === "busy";
                  return (
                    <Pressable
                      key={session.id}
                      onPress={() => router.push({ pathname: "/chat/[id]", params: { id: session.id } })}
                      style={({ pressed }) => ({
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        padding: 11,
                        borderRadius: radius.md,
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                        opacity: pressed ? 0.8 : 1,
                      })}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 13,
                          backgroundColor: busy ? colors.caramelSoft : colors.accentSoft,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons
                          name={busy ? "hourglass-outline" : "chatbubbles-outline"}
                          size={18}
                          color={busy ? colors.caramel : colors.accentDeep}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={2}
                          style={{ fontFamily: fonts.latinMedium, fontSize: 13.5, color: colors.text, lineHeight: 19 }}
                        >
                          {sessionTitle(session)}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 3 }}>
                          <Ionicons name="folder-outline" size={10} color={colors.textMuted} />
                          <Text
                            numberOfLines={1}
                            style={{ fontFamily: fonts.latinRegular, fontSize: 10, color: colors.textMuted, maxWidth: 120 }}
                          >
                            {projectLabel(session.directory)}
                          </Text>
                          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10, color: colors.textMuted }}>
                            ·
                          </Text>
                          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10, color: colors.textMuted }}>
                            {relativeTime(session.time.updated)}
                          </Text>
                          {busy ? (
                            <View
                              style={{
                                marginLeft: 3,
                                backgroundColor: colors.caramelSoft,
                                borderRadius: 5,
                                paddingHorizontal: 5,
                                paddingVertical: 1,
                              }}
                            >
                              <Text style={{ fontFamily: fonts.latinMedium, fontSize: 8.5, color: colors.caramel }}>
                                生成中
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>
                      <IconButton
                        icon="ellipsis-horizontal"
                        onPress={() => setMenuSession(session)}
                        accessibilityLabel="会话操作"
                        size={30}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          {rootSessions.length > 0 && groups.length === 0 ? (
            <EmptyState title="没找到这个对话" body="换个关键词试试，或者新建一段新的聊天。" />
          ) : null}

          <Text
            style={{
              fontFamily: fonts.latinRegular,
              fontSize: 10.5,
              lineHeight: 16,
              color: colors.textMuted,
              textAlign: "center",
              marginTop: space.xxl,
            }}
          >
            由你电脑上的 OpenCode 驱动 · 对话不经过第三方服务器
          </Text>
        </View>
      </ScrollView>

      <ModelSheet visible={modelOpen} onClose={() => setModelOpen(false)} />

      <Sheet visible={projectOpen} onClose={() => setProjectOpen(false)} title="在哪里聊天？" scroll maxHeightRatio={0.6}>
        <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12, color: colors.textSecondary, marginBottom: space.md }}>
          选择 OpenCode 的工作目录，新对话会在这个项目里运行。
        </Text>
        <Pressable
          onPress={() => {
            setSelectedProject(null);
            setProjectOpen(false);
          }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            padding: 12,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: !selectedProject ? colors.accent : colors.border,
            backgroundColor: !selectedProject ? colors.accentSoft : colors.surface,
            marginBottom: 7,
          }}
        >
          <Ionicons name="home-outline" size={17} color={colors.accentDeep} />
          <Text style={{ fontFamily: fonts.latinMedium, fontSize: 13, color: colors.text, flex: 1 }}>
            默认位置
          </Text>
          {!selectedProject ? <Ionicons name="checkmark-circle" size={17} color={colors.accentDeep} /> : null}
        </Pressable>
        {app.projects.map((project) => {
          const active = selectedProject?.worktree === project.worktree;
          return (
            <Pressable
              key={project.id}
              onPress={() => {
                setSelectedProject({ worktree: project.worktree, name: projectLabel(project.worktree) });
                setProjectOpen(false);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                padding: 12,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accentSoft : colors.surface,
                marginBottom: 7,
              }}
            >
              <Ionicons name="folder-outline" size={17} color={colors.accentDeep} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.latinMedium, fontSize: 13, color: colors.text }}>
                  {projectLabel(project.worktree)}
                </Text>
                <Text numberOfLines={1} style={{ fontFamily: fonts.latinRegular, fontSize: 10, color: colors.textMuted }}>
                  {project.worktree}
                </Text>
              </View>
              {active ? <Ionicons name="checkmark-circle" size={17} color={colors.accentDeep} /> : null}
            </Pressable>
          );
        })}
        {!app.projects.length ? (
          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12, color: colors.textMuted }}>
            还没有读取到项目列表，先去设置里刷新一下。
          </Text>
        ) : null}
      </Sheet>

      <Sheet
        visible={!!menuSession}
        onClose={() => setMenuSession(null)}
        title={menuSession ? sessionTitle(menuSession) : ""}
      >
        {menuSession ? (
          <View style={{ gap: 8, paddingBottom: space.sm }}>
            <SquishyButton
              label="打开对话"
              icon="open-outline"
              fullWidth
              onPress={() => {
                const id = menuSession.id;
                setMenuSession(null);
                router.push({ pathname: "/chat/[id]", params: { id } });
              }}
            />
            <SquishyButton
              label="复制标题"
              icon="copy-outline"
              variant="secondary"
              fullWidth
              onPress={async () => {
                await Clipboard.setStringAsync(sessionTitle(menuSession));
                hapticSuccess();
                setMenuSession(null);
              }}
            />
            <SquishyButton
              label="删除对话"
              icon="trash-outline"
              variant="danger"
              fullWidth
              onPress={() => confirmDelete(menuSession)}
            />
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

function Step({ index, text }: { index: number; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <View
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          backgroundColor: colors.surfaceAlt,
          alignItems: "center",
          justifyContent: "center",
          marginTop: 1,
        }}
      >
        <Text style={{ fontFamily: fonts.latin, fontSize: 9.5, color: colors.accentDeep }}>{index}</Text>
      </View>
      <Text style={{ flex: 1, fontFamily: fonts.latinRegular, fontSize: 12, lineHeight: 18, color: colors.textSecondary }}>
        {text}
      </Text>
    </View>
  );
}

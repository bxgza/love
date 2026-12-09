import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  Message,
  Part,
  Permission,
  Session,
  TextPart,
  UserMessage,
} from "@opencode-ai/sdk/client";
import { ChatInput } from "../../src/components/ChatInput";
import { IkemenBadge, IkemenMascot } from "../../src/components/IkemenMascot";
import { MarkdownMessage } from "../../src/components/Markdown";
import { ModelPill, ModelSheet } from "../../src/components/ModelSheet";
import { SessionDrawer } from "../../src/components/SessionDrawer";
import { ToolCallCard } from "../../src/components/ToolCallCard";
import {
  Chip,
  IconButton,
  Sheet,
  SquishyButton,
  hapticLight,
  hapticSuccess,
} from "../../src/components/ui";
import { errorText, projectLabel, sessionTitle } from "../../src/lib/opencode";
import { PERSONA_SYSTEM } from "../../src/lib/persona";
import { useApp } from "../../src/store/AppProvider";
import { fonts, radius, space } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

type ChatItem = { info: Message; parts: Part[]; local?: boolean };

const NEW_CHAT_ID = "new";

function textOf(item: ChatItem): string {
  return item.parts
    .filter((part): part is TextPart => part.type === "text" && !part.synthetic)
    .map((part) => part.text)
    .join("\n\n");
}

function sortItems(items: ChatItem[]): ChatItem[] {
  return [...items].sort((a, b) => a.info.time.created - b.info.time.created);
}

function mergeParts(parts: Part[], part: Part): Part[] {
  const index = parts.findIndex((item) => item.id === part.id);
  if (index === -1) return [...parts, part];
  const next = [...parts];
  next[index] = part;
  return next;
}

function timeLabel(timestamp: number) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export default function ChatScreen() {
  const { colors } = useTheme();
  const app = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; q?: string; project?: string }>();
  const rawId = typeof params.id === "string" ? params.id : NEW_CHAT_ID;
  const prefill = typeof params.q === "string" ? params.q : "";
  const projectDirectory = typeof params.project === "string" ? params.project : undefined;

  const [pendingId, setPendingId] = useState<string | null>(null);
  const sessionId = rawId !== NEW_CHAT_ID ? rawId : pendingId;
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [loading, setLoading] = useState(rawId !== NEW_CHAT_ID);
  const [loadError, setLoadError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [searchMode, setSearchMode] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [permission, setPermission] = useState<Permission | null>(null);
  const [sessionError, setSessionError] = useState("");
  const [showJump, setShowJump] = useState(false);

  const listRef = useRef<FlatList<ChatItem>>(null);
  const atBottomRef = useRef(true);
  const prefillUsed = useRef(false);
  const justCreatedRef = useRef<string | null>(null);

  useEffect(() => {
    if (justCreatedRef.current && rawId === justCreatedRef.current) {
      justCreatedRef.current = null;
      return;
    }
    setPendingId(null);
    setMessages([]);
    setDraft("");
    setPermission(null);
    setSessionError("");
    setLoadError("");
    setLoading(false);
  }, [rawId]);

  useEffect(() => {
    if (!prefillUsed.current && prefill) {
      prefillUsed.current = true;
      setDraft(prefill);
    }
  }, [prefill]);

  const liveSession: Session | undefined = useMemo(
    () => app.sessions.find((item) => item.id === sessionId),
    [app.sessions, sessionId],
  );

  const fetchMessages = useCallback(
    async (sid: string, silent = false) => {
      if (!app.client) return;
      try {
        const res = await app.client.session.messages({ path: { id: sid } });
        if (res.error) throw res.error;
        const incoming = sortItems(
          (res.data ?? []).map((item) => ({ info: item.info, parts: item.parts })),
        );
        setMessages((prev) => {
          const incomingUserTexts = new Set(
            incoming.filter((item) => item.info.role === "user").map(textOf),
          );
          const locals = prev.filter((item) => item.local && !incomingUserTexts.has(textOf(item)));
          return sortItems([...incoming, ...locals]);
        });
        if (!silent) setLoadError("");
      } catch (error) {
        if (!silent) setLoadError(errorText(error));
      }
    },
    [app.client],
  );

  useEffect(() => {
    if (!sessionId) return;
    let alive = true;
    setLoading(true);
    fetchMessages(sessionId).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [sessionId, fetchMessages]);

  const subscribe = app.subscribe;

  useEffect(() => {
    return subscribe((event) => {
      const props: any = event.properties ?? {};
      const sid: string | undefined =
        props.sessionID ?? props.info?.sessionID ?? props.part?.sessionID;
      if (!sessionId || sid !== sessionId) return;

      if (event.type === "message.updated") {
        const info = props.info as Message;
        if (!info?.id) return;
        setMessages((prev) => {
          const exists = prev.some((item) => item.info.id === info.id);
          const next = exists
            ? prev.map((item) =>
                item.info.id === info.id ? { ...item, info, local: false } : item,
              )
            : [...prev, { info, parts: [] }];
          return sortItems(next);
        });
      } else if (event.type === "message.part.updated") {
        const part = props.part as Part;
        if (!part?.messageID) return;
        setMessages((prev) => {
          let next = prev;
          const hasMessage = prev.some((item) => item.info.id === part.messageID);
          if (!hasMessage) return prev;
          next = prev.map((item) =>
            item.info.id === part.messageID
              ? { ...item, parts: mergeParts(item.parts, part) }
              : item,
          );
          if (part.type === "text") {
            next = next.filter(
              (item) => !(item.local && item.info.role === "user" && textOf(item) === part.text),
            );
          }
          return sortItems(next);
        });
      } else if (event.type === "message.part.removed") {
        setMessages((prev) =>
          prev.map((item) =>
            item.info.id === props.messageID
              ? { ...item, parts: item.parts.filter((part) => part.id !== props.partID) }
              : item,
          ),
        );
      } else if (event.type === "message.removed") {
        setMessages((prev) => prev.filter((item) => item.info.id !== props.messageID));
      } else if (event.type === "permission.updated") {
        const perm = props as Permission;
        if (perm?.id && perm.sessionID === sessionId) {
          setPermission(perm);
          hapticLight();
        }
      } else if (event.type === "permission.replied") {
        setPermission((prev) => (prev && prev.id === props.permissionID ? null : prev));
      } else if (event.type === "session.error") {
        setSessionError(errorText(props.error));
      } else if (event.type === "session.idle") {
        setSending(false);
        void fetchMessages(sessionId, true);
      }
    });
  }, [subscribe, sessionId, fetchMessages]);

  useEffect(() => {
    if (!sending || !sessionId || !app.client) return;
    let ticks = 0;
    const timer = setInterval(async () => {
      ticks += 1;
      if (ticks < 2) return;
      try {
        const res = await app.client!.session.status();
        const status = res.data?.[sessionId];
        if (status?.type === "idle") {
          setSending(false);
          void fetchMessages(sessionId, true);
        }
      } catch {}
    }, 6000);
    return () => clearInterval(timer);
  }, [sending, sessionId, app.client, fetchMessages]);

  const status = sessionId ? app.sessionStatus[sessionId] : undefined;
  const busy = sending || status?.type === "busy" || status?.type === "retry";

  const scrollToBottom = useCallback((animated = true) => {
    listRef.current?.scrollToEnd({ animated });
  }, []);

  useEffect(() => {
    if (atBottomRef.current) {
      const timer = setTimeout(() => scrollToBottom(true), 60);
      return () => clearTimeout(timer);
    }
  }, [messages, busy, scrollToBottom]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const distance = contentSize.height - contentOffset.y - layoutMeasurement.height;
    atBottomRef.current = distance < 120;
    setShowJump(distance > 320);
  };

  const send = async () => {
    const content = draft.trim();
    if (!content || !app.client) return;
    if (!app.currentModel) {
      Alert.alert("还没有可用模型", "请先在设置里刷新模型列表，或检查电脑上的 OpenCode 配置。");
      return;
    }
    const client = app.client;
    const model = app.currentModel;
    setDraft("");
    setSessionError("");
    setSending(true);
    atBottomRef.current = true;

    let sid = sessionId;
    try {
      if (!sid) {
        const created = await client.session.create({
          body: {},
          query: projectDirectory ? { directory: projectDirectory } : undefined,
        });
        if (created.error) throw created.error;
        sid = created.data?.id;
        if (!sid) throw new Error("创建会话失败");
        justCreatedRef.current = sid;
        setPendingId(sid);
        router.replace({ pathname: "/chat/[id]", params: { id: sid } });
      }

      const promptText = searchMode
        ? `${content}\n\n（请优先使用 websearch 工具联网搜索最新信息，并在回答中列出真实来源链接。）`
        : content;

      const tempId = `local-${Date.now()}`;
      const tempInfo: UserMessage = {
        id: tempId,
        sessionID: sid,
        role: "user",
        time: { created: Date.now() },
        agent: "build",
        model: { providerID: model.providerID, modelID: model.modelID },
      };
      const tempPart: TextPart = {
        id: `${tempId}-text`,
        sessionID: sid,
        messageID: tempId,
        type: "text",
        text: promptText,
      };
      setMessages((prev) => sortItems([...prev, { info: tempInfo, parts: [tempPart], local: true }]));

      const res = await client.session.promptAsync({
        path: { id: sid },
        body: {
          model: { providerID: model.providerID, modelID: model.modelID },
          system: PERSONA_SYSTEM,
          parts: [{ type: "text", text: promptText }],
        },
      });
      if (res.error) throw res.error;
      setTimeout(() => {
        if (sid) void fetchMessages(sid, true);
      }, 600);
    } catch (error) {
      setSending(false);
      setMessages((prev) => prev.filter((item) => !item.local));
      setDraft(content);
      Alert.alert("发送失败", errorText(error));
    }
  };

  const stop = async () => {
    if (!app.client || !sessionId) return;
    try {
      await app.client.session.abort({ path: { id: sessionId } });
    } catch (error) {
      Alert.alert("停止失败", errorText(error));
    } finally {
      setSending(false);
    }
  };

  const respondPermission = async (response: "once" | "always" | "reject") => {
    if (!app.client || !sessionId || !permission) return;
    const permissionID = permission.id;
    setPermission(null);
    if (response !== "reject") {
      setSending(true);
    } else {
      setSending(false);
    }
    try {
      await app.client.postSessionIdPermissionsPermissionId({
        path: { id: sessionId, permissionID },
        body: { response },
      });
      hapticSuccess();
    } catch (error) {
      Alert.alert("提交失败", errorText(error));
    }
  };

  const deleteSession = () => {
    setMenuOpen(false);
    if (!app.client || !sessionId) {
      router.back();
      return;
    }
    const targetId = sessionId;
    Alert.alert("删除这个对话？", "电脑上的会话记录也会一起删除，无法恢复。", [
      { text: "再想想", style: "cancel" },
      {
        text: "删除",
        style: "destructive",
        onPress: async () => {
          try {
            await app.client!.session.delete({ path: { id: targetId } });
            hapticSuccess();
            router.replace("/");
          } catch (error) {
            Alert.alert("删除失败", errorText(error));
          }
        },
      },
    ]);
  };

  const title = sessionId ? sessionTitle(liveSession) : "新对话";
  const subtitle = busy
    ? "正在生成…"
    : app.connection === "connected"
      ? "阿澈在线"
      : app.connection === "reconnecting"
        ? "正在重连…"
        : app.connection === "error"
          ? "连接异常"
          : "准备中";

  const lastItem = messages[messages.length - 1];
  const showTyping =
    busy &&
    (!lastItem ||
      lastItem.info.role === "user" ||
      (lastItem.info.role === "assistant" &&
        !lastItem.parts.some(
          (part) => (part.type === "text" && part.text.trim()) || part.type === "tool",
        )));

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <View
        style={{
          paddingTop: insets.top + 2,
          backgroundColor: colors.bg,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          zIndex: 2,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 2,
            paddingHorizontal: 6,
            paddingVertical: 6,
          }}
        >
          <IconButton icon="chevron-back" onPress={() => router.back()} accessibilityLabel="返回" size={38} />
          <IconButton
            icon="albums-outline"
            onPress={() => {
              setDrawerOpen(true);
              void app.refreshSessions();
            }}
            accessibilityLabel="历史对话"
            size={34}
          />
          <View style={{ flex: 1, minWidth: 0, marginRight: 4 }}>
            <Text numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 17, color: colors.text }}>
              {title}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor:
                    app.connection === "connected" ? colors.mint : colors.textMuted,
                }}
              />
              <Text
                numberOfLines={1}
                style={{ fontFamily: fonts.latinRegular, fontSize: 9.5, color: colors.textMuted }}
              >
                {liveSession ? `${projectLabel(liveSession.directory)} · ` : ""}
                {subtitle}
              </Text>
            </View>
          </View>
          <ModelPill onPress={() => setModelOpen(true)} compact />
          <IconButton
            icon="ellipsis-horizontal"
            onPress={() => setMenuOpen(true)}
            accessibilityLabel="对话操作"
            size={34}
          />
        </View>
        {app.connection === "error" || app.connection === "reconnecting" ? (
          <Pressable
            onPress={() => void app.refreshAll()}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              backgroundColor: colors.caramelSoft,
              paddingVertical: 5,
            }}
          >
            <Ionicons name="cloud-offline-outline" size={12} color={colors.caramel} />
            <Text style={{ fontFamily: fonts.latinMedium, fontSize: 10, color: colors.caramel }}>
              {app.connectionError || "连接断开，点这里重试"}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={{ flex: 1 }}>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: -60,
            top: -30,
            width: 180,
            height: 180,
            borderRadius: 90,
            backgroundColor: colors.accent,
            opacity: 0.05,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: -70,
            bottom: 60,
            width: 170,
            height: 170,
            borderRadius: 85,
            backgroundColor: colors.mint,
            opacity: 0.05,
          }}
        />

        {loading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <IkemenMascot size={86} mood="sleepy" />
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12, color: colors.textSecondary, marginTop: space.sm }}>
              正在翻聊天记录…
            </Text>
          </View>
        ) : loadError ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl }}>
            <IkemenMascot size={80} mood="sleepy" />
            <Text style={{ fontFamily: fonts.display, fontSize: 19, color: colors.text, marginTop: space.md }}>
              读不到这段对话
            </Text>
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12, lineHeight: 18, color: colors.textSecondary, textAlign: "center", marginTop: 4 }}>
              {loadError}
            </Text>
            <View style={{ marginTop: space.md }}>
              <SquishyButton
                label="重试"
                icon="refresh"
                onPress={() => {
                  if (sessionId) {
                    setLoading(true);
                    setLoadError("");
                    fetchMessages(sessionId).finally(() => setLoading(false));
                  }
                }}
              />
            </View>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.info.id}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: space.md,
              paddingTop: space.md,
              paddingBottom: space.md,
              flexGrow: 1,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            onScroll={onScroll}
            scrollEventThrottle={80}
            onScrollBeginDrag={Keyboard.dismiss}
            onContentSizeChange={() => {
              if (atBottomRef.current) scrollToBottom(false);
            }}
            renderItem={({ item }) => <MessageView item={item} />}
            ListEmptyComponent={
              <ChatEmptyState
                onPick={(text) => setDraft(text)}
                searching={searchMode}
              />
            }
            ListFooterComponent={
              <View>
                {showTyping ? <TypingRow /> : null}
                {sessionError ? (
                  <View
                    style={{
                      marginTop: space.sm,
                      padding: 11,
                      borderRadius: radius.md,
                      backgroundColor: colors.dangerSoft,
                      borderWidth: 1,
                      borderColor: colors.danger + "55",
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Ionicons name="alert-circle" size={14} color={colors.danger} />
                        <Text style={{ fontFamily: fonts.latin, fontSize: 12, color: colors.danger }}>
                          模型返回了错误
                        </Text>
                      </View>
                      <Pressable onPress={() => setSessionError("")} hitSlop={8}>
                        <Ionicons name="close" size={13} color={colors.danger} />
                      </Pressable>
                    </View>
                    <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11, lineHeight: 17, color: colors.danger, marginTop: 4 }}>
                      {sessionError}
                    </Text>
                  </View>
                ) : null}
              </View>
            }
          />
        )}

        {showJump ? (
          <Pressable
            onPress={() => {
              atBottomRef.current = true;
              scrollToBottom(true);
            }}
            style={{
              position: "absolute",
              right: space.lg,
              bottom: space.md,
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
              shadowColor: colors.shadow,
              shadowOpacity: 0.15,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 4 },
              elevation: 4,
            }}
          >
            <Ionicons name="arrow-down" size={17} color={colors.accentDeep} />
          </Pressable>
        ) : null}
      </View>

      <ChatInput
        value={draft}
        onChangeText={setDraft}
        onSend={send}
        onStop={stop}
        busy={busy}
        disabled={!app.client || (!app.activeServer && false)}
        searchEnabled={searchMode}
        onToggleSearch={() => setSearchMode((value) => !value)}
      />

      <ModelSheet visible={modelOpen} onClose={() => setModelOpen(false)} />

      <SessionDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        sessions={app.sessions}
        currentId={sessionId}
        status={app.sessionStatus}
        loading={app.sessionsLoading}
        onRefresh={() => void app.refreshSessions()}
        onSelect={(id) => {
          setDrawerOpen(false);
          if (id === sessionId) return;
          router.replace({ pathname: "/chat/[id]", params: { id } });
        }}
        onNew={() => {
          setDrawerOpen(false);
          justCreatedRef.current = null;
          router.replace({ pathname: "/chat/[id]", params: { id: NEW_CHAT_ID } });
        }}
      />

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={title}>
        <View style={{ gap: 8, paddingBottom: space.sm }}>
          {busy ? (
            <SquishyButton
              label="停止生成"
              icon="stop-circle-outline"
              variant="danger"
              fullWidth
              onPress={() => {
                setMenuOpen(false);
                void stop();
              }}
            />
          ) : null}
          <SquishyButton
            label="刷新消息"
            icon="refresh-outline"
            variant="secondary"
            fullWidth
            onPress={() => {
              setMenuOpen(false);
              if (sessionId) void fetchMessages(sessionId);
            }}
          />
          <SquishyButton
            label="复制会话 ID"
            icon="copy-outline"
            variant="secondary"
            fullWidth
            disabled={!sessionId}
            onPress={async () => {
              if (!sessionId) return;
              await Clipboard.setStringAsync(sessionId);
              hapticSuccess();
              setMenuOpen(false);
            }}
          />
          <SquishyButton
            label={sessionId ? "删除对话" : "返回首页"}
            icon={sessionId ? "trash-outline" : "home-outline"}
            variant="danger"
            fullWidth
            onPress={deleteSession}
          />
        </View>
      </Sheet>

      <Sheet
        visible={!!permission}
        onClose={() => respondPermission("reject")}
        title="需要你的允许"
      >
        {permission ? (
          <View style={{ paddingBottom: space.sm }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                backgroundColor: colors.caramelSoft,
                padding: 12,
                borderRadius: radius.md,
                marginBottom: space.md,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  backgroundColor: colors.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="hand-left-outline" size={18} color={colors.caramel} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.latin, fontSize: 13, color: colors.text }}>
                  {permission.title}
                </Text>
                <Text style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, color: colors.textSecondary, marginTop: 1 }}>
                  {permission.type}
                  {permission.pattern
                    ? ` · ${Array.isArray(permission.pattern) ? permission.pattern.join(", ") : permission.pattern}`
                    : ""}
                </Text>
              </View>
            </View>
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11.5, lineHeight: 17, color: colors.textSecondary, marginBottom: space.md }}>
              OpenCode 想在你的电脑上执行这个操作。允许后，工具状态和结果会真实显示在对话里。
            </Text>
            <View style={{ gap: 8 }}>
              <SquishyButton label="允许一次" icon="checkmark" fullWidth onPress={() => respondPermission("once")} />
              <SquishyButton label="总是允许" icon="shield-checkmark-outline" variant="secondary" fullWidth onPress={() => respondPermission("always")} />
              <SquishyButton label="拒绝" icon="close" variant="danger" fullWidth onPress={() => respondPermission("reject")} />
            </View>
          </View>
        ) : null}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const MessageView = memo(function MessageView({ item }: { item: ChatItem }) {
  const { colors } = useTheme();
  const content = textOf(item);

  const copy = async () => {
    if (!content) return;
    await Clipboard.setStringAsync(content);
    hapticSuccess();
  };

  if (item.info.role === "user") {
    return (
      <View style={{ alignItems: "flex-end", marginVertical: 5, paddingLeft: 44 }}>
        <View
          style={{
            maxWidth: "100%",
            backgroundColor: colors.bubbleUser,
            borderRadius: radius.bubble,
            borderTopRightRadius: 8,
            paddingHorizontal: 14,
            paddingVertical: 10,
            opacity: item.local ? 0.75 : 1,
          }}
        >
          <Text style={{ color: colors.bubbleUserText, fontSize: 15.5, lineHeight: 23 }}>{content}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3, marginRight: 4 }}>
          {item.local ? (
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 9, color: colors.textMuted }}>
              发送中…
            </Text>
          ) : (
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 9, color: colors.textMuted }}>
              {timeLabel(item.info.time.created)}
            </Text>
          )}
          <Pressable onPress={copy} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <Ionicons name="copy-outline" size={10} color={colors.textMuted} />
            <Text style={{ fontFamily: fonts.latinMedium, fontSize: 9, color: colors.textMuted }}>复制</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const assistant = item.info.role === "assistant" ? item.info : null;
  const hasContent = item.parts.some(
    (part) => part.type === "tool" || (part.type === "text" && part.text.trim()) || part.type === "reasoning",
  );

  return (
    <View style={{ marginVertical: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5, marginLeft: 2 }}>
        <IkemenBadge size={26} />
        <Text style={{ fontFamily: fonts.display, fontSize: 14, color: colors.text }}>阿澈</Text>
        <Text style={{ fontFamily: fonts.latinRegular, fontSize: 9, color: colors.textMuted }}>
          {timeLabel(item.info.time.created)}
        </Text>
      </View>

      <View
        style={{
          marginLeft: 32,
          backgroundColor: colors.bubbleAi,
          borderRadius: radius.bubble,
          borderTopLeftRadius: 8,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: 12,
          paddingVertical: 10,
        }}
      >
        {hasContent ? (
          item.parts.map((part) => {
            if (part.type === "text") {
              if (!part.text.trim()) return null;
              return <MarkdownMessage key={part.id} content={part.text} />;
            }
            if (part.type === "reasoning") {
              return <ReasoningBlock key={part.id} text={part.text} />;
            }
            if (part.type === "tool") {
              return <ToolCallCard key={part.id} part={part} />;
            }
            if (part.type === "subtask") {
              return (
                <Chip key={part.id} label={`子任务 · ${part.description || part.agent}`} icon="git-branch-outline" style={{ marginVertical: 4 }} />
              );
            }
            return null;
          })
        ) : (
          <Text style={{ fontFamily: fonts.latinRegular, fontSize: 12.5, color: colors.textMuted }}>
            {assistant?.error ? "" : "阿澈正在想…"}
          </Text>
        )}

        {assistant?.error ? (
          <View
            style={{
              marginTop: 6,
              padding: 9,
              borderRadius: radius.sm,
              backgroundColor: colors.dangerSoft,
            }}
          >
            <Text style={{ fontFamily: fonts.latinRegular, fontSize: 11.5, lineHeight: 17, color: colors.danger }}>
              {errorText(assistant.error)}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4, marginLeft: 34 }}>
        {content ? (
          <Pressable onPress={copy} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <Ionicons name="copy-outline" size={10} color={colors.textMuted} />
            <Text style={{ fontFamily: fonts.latinMedium, fontSize: 9, color: colors.textMuted }}>复制</Text>
          </Pressable>
        ) : null}
        {assistant ? (
          <Text
            numberOfLines={1}
            style={{ fontFamily: fonts.latinRegular, fontSize: 8.5, color: colors.textMuted, flexShrink: 1 }}
          >
            {assistant.providerID}/{assistant.modelID}
          </Text>
        ) : null}
      </View>
    </View>
  );
});

function ReasoningBlock({ text }: { text: string }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  if (!text.trim()) return null;
  return (
    <View
      style={{
        borderRadius: radius.sm,
        backgroundColor: colors.lavenderSoft,
        marginVertical: 4,
        overflow: "hidden",
      }}
    >
      <Pressable
        onPress={() => {
          hapticLight();
          setOpen((value) => !value);
        }}
        style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 7 }}
      >
        <Ionicons name="bulb-outline" size={12} color={colors.lavender} />
        <Text style={{ fontFamily: fonts.latin, fontSize: 10.5, color: colors.lavender, flex: 1 }}>
          思考过程
        </Text>
        <Text style={{ fontFamily: fonts.latinRegular, fontSize: 8.5, color: colors.textMuted }}>
          {open ? "收起" : "展开"}
        </Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={11} color={colors.lavender} />
      </Pressable>
      {open ? (
        <Text
          style={{
            fontFamily: fonts.latinRegular,
            fontSize: 11.5,
            lineHeight: 18,
            color: colors.textSecondary,
            paddingHorizontal: 10,
            paddingBottom: 9,
          }}
        >
          {text}
        </Text>
      ) : null}
    </View>
  );
}

function ChatEmptyState({
  onPick,
  searching,
}: {
  onPick: (text: string) => void;
  searching: boolean;
}) {
  const { colors } = useTheme();
  const app = useApp();
  const suggestions = app.uiCopy.suggestions;
  return (
    <View style={{ flex: 1, justifyContent: "center", paddingVertical: space.xl }}>
      <View style={{ alignItems: "center" }}>
        <IkemenMascot size={104} />
      </View>
      <Text
        style={{
          fontFamily: fonts.display,
          fontSize: 24,
          color: colors.text,
          textAlign: "center",
          marginTop: space.sm,
        }}
      >
        {app.uiCopy.chatTitle}
      </Text>
      <Text
        style={{
          fontFamily: fonts.latinRegular,
          fontSize: 12.5,
          lineHeight: 19,
          color: colors.textSecondary,
          textAlign: "center",
          marginTop: 4,
          paddingHorizontal: space.xl,
        }}
      >
        {app.uiCopy.chatBody}
      </Text>
      <View style={{ alignItems: "center", marginTop: space.lg, paddingHorizontal: space.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 7 }}>
          {suggestions.map((text) => (
            <Chip key={text} label={text} icon="sparkles-outline" tone="accent" onPress={() => onPick(text)} />
          ))}
        </View>
      </View>
      {searching ? (
        <View style={{ alignItems: "center", marginTop: space.md }}>
          <Text style={{ fontFamily: fonts.latinMedium, fontSize: 10.5, color: colors.mint }}>
            联网优先已打开，发送后会让 Agent 使用 websearch
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function TypingRow() {
  const { colors } = useTheme();
  const app = useApp();
  const [quip, setQuip] = useState(app.uiCopy.typing[0] ?? "正在想…");
  useEffect(() => {
    const list = app.uiCopy.typing;
    setQuip(list[Math.floor(Math.random() * list.length)] ?? "正在想…");
  }, [app.uiCopy.typing]);
  const dots = useMemo(() => [new Animated.Value(0.3), new Animated.Value(0.3), new Animated.Value(0.3)], []);
  useEffect(() => {
    const animations = dots.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 160),
          Animated.timing(value, { toValue: 1, duration: 380, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0.3, duration: 380, useNativeDriver: true }),
          Animated.delay(320 - index * 120),
        ]),
      ),
    );
    animations.forEach((animation) => animation.start());
    return () => animations.forEach((animation) => animation.stop());
  }, [dots]);

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginTop: space.sm, marginLeft: 4 }}>
      <IkemenBadge size={24} />
      <Text style={{ fontFamily: fonts.latinMedium, fontSize: 10.5, color: colors.textMuted }}>
        {quip}
      </Text>
      <View style={{ flexDirection: "row", gap: 3 }}>
        {dots.map((value, index) => (
          <Animated.View
            key={index}
            style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent, opacity: value }}
          />
        ))}
      </View>
    </View>
  );
}

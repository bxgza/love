import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { isFreeModel, prettyModelName, providerName, type Model } from "../lib/opencode";
import { useApp } from "../store/AppProvider";
import { fonts, radius, space } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { Chip, Dot, Sheet, hapticSuccess } from "./ui";

type Filter = "all" | "free" | "tools";

export function ModelSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { providers, currentModel, selectModel, modelsLoading, refreshProviders } = useApp();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers
      .map((provider) => {
        const models = Object.values(provider.models).filter((model) => {
          if (filter === "free" && !isFreeModel(model)) return false;
          if (filter === "tools" && !model.capabilities?.toolcall) return false;
          if (!q) return true;
          return (
            model.name.toLowerCase().includes(q) ||
            model.id.toLowerCase().includes(q) ||
            provider.name.toLowerCase().includes(q) ||
            provider.id.toLowerCase().includes(q)
          );
        });
        return { provider, models };
      })
      .filter((entry) => entry.models.length > 0);
  }, [providers, filter, query]);

  return (
    <Sheet visible={visible} onClose={onClose} title="选择模型" scroll>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.full,
          paddingHorizontal: space.md,
          borderWidth: 1,
          borderColor: colors.border,
          marginBottom: space.md,
        }}
      >
        <Ionicons name="search" size={16} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="搜索模型"
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, height: 42, color: colors.text, fontFamily: fonts.latinMedium, fontSize: 14 }}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query ? (
          <Pressable onPress={() => setQuery("")} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={{ flexDirection: "row", gap: 7, marginBottom: space.md }}>
        <Chip label="全部" active={filter === "all"} onPress={() => setFilter("all")} />
        <Chip label="免费" active={filter === "free"} onPress={() => setFilter("free")} tone="mint" />
        <Chip label="支持工具" active={filter === "tools"} onPress={() => setFilter("tools")} tone="caramel" />
        <Chip label="刷新" icon="refresh" onPress={refreshProviders} tone="neutral" />
      </View>

      {modelsLoading && !providers.length ? (
        <Text style={{ color: colors.textSecondary, fontFamily: fonts.latinRegular, fontSize: 13, paddingVertical: space.lg }}>
          正在读取模型列表…
        </Text>
      ) : null}

      {!modelsLoading && !providers.length ? (
        <Text style={{ color: colors.textSecondary, fontFamily: fonts.latinRegular, fontSize: 13, paddingVertical: space.lg }}>
          还没有拿到模型，请先连接你的电脑。
        </Text>
      ) : null}

      {filtered.map(({ provider, models }) => (
        <View key={provider.id} style={{ marginBottom: space.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 7 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: colors.accent,
              }}
            />
            <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.text }}>
              {providerName(provider)}
            </Text>
            <Text style={{ fontFamily: fonts.latinMedium, fontSize: 11, color: colors.textMuted }}>
              {models.length}
            </Text>
          </View>
          <View
            style={{
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              overflow: "hidden",
            }}
          >
            {models.map((model, index) => (
              <ModelRow
                key={model.id}
                model={model}
                selected={currentModel?.providerID === provider.id && currentModel.modelID === model.id}
                last={index === models.length - 1}
                onPress={() => {
                  selectModel({ providerID: provider.id, modelID: model.id, provider, model });
                  hapticSuccess();
                  onClose();
                }}
              />
            ))}
          </View>
        </View>
      ))}

      {filtered.length === 0 && providers.length ? (
        <Text style={{ color: colors.textSecondary, fontFamily: fonts.latinRegular, fontSize: 13, textAlign: "center", paddingVertical: space.xl }}>
          没有匹配的模型，换个关键词试试
        </Text>
      ) : null}

      <Text
        style={{
          fontFamily: fonts.latinRegular,
          fontSize: 11.5,
          lineHeight: 17,
          color: colors.textMuted,
          textAlign: "center",
          marginTop: space.sm,
        }}
      >
        模型列表实时来自你电脑上的 OpenCode，不会伪造可用模型。
      </Text>
    </Sheet>
  );
}

function ModelRow({
  model,
  selected,
  last,
  onPress,
}: {
  model: Model;
  selected: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: space.md,
        paddingVertical: 11,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
        backgroundColor: selected ? colors.accentSoft : pressed ? colors.surfaceAlt : "transparent",
      })}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <Text style={{ fontFamily: fonts.latin, fontSize: 13.5, color: colors.text }} numberOfLines={1}>
            {prettyModelName(model)}
          </Text>
          {isFreeModel(model) ? (
            <View
              style={{
                backgroundColor: colors.mintSoft,
                paddingHorizontal: 5,
                paddingVertical: 1,
                borderRadius: 5,
              }}
            >
              <Text style={{ fontFamily: fonts.latin, fontSize: 9, color: colors.mint }}>FREE</Text>
            </View>
          ) : null}
          {model.capabilities?.reasoning ? (
            <Ionicons name="bulb-outline" size={11} color={colors.lavender} />
          ) : null}
          {model.capabilities?.attachment ? (
            <Ionicons name="image-outline" size={11} color={colors.caramel} />
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          style={{ fontFamily: fonts.latinRegular, fontSize: 10.5, color: colors.textMuted, marginTop: 1 }}
        >
          {model.id}
        </Text>
      </View>
      {selected ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Dot color={colors.accent} size={6} />
          <Ionicons name="checkmark-circle" size={18} color={colors.accentDeep} />
        </View>
      ) : null}
    </Pressable>
  );
}

export function ModelPill({ onPress, compact = false }: { onPress: () => void; compact?: boolean }) {
  const { colors } = useTheme();
  const { currentModel } = useApp();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: compact ? 10 : 12,
        paddingVertical: 7,
        borderRadius: radius.full,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        maxWidth: compact ? 180 : 240,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name="sparkles" size={13} color={colors.accentDeep} />
      <Text
        numberOfLines={1}
        style={{ fontFamily: fonts.latinMedium, fontSize: 12, color: colors.text, flexShrink: 1 }}
      >
        {currentModel ? prettyModelName(currentModel.model) : "选择模型"}
      </Text>
      <Ionicons name="chevron-down" size={12} color={colors.textMuted} />
    </Pressable>
  );
}

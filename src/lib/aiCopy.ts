import AsyncStorage from "@react-native-async-storage/async-storage";
import type { OpencodeClient } from "./opencode";
import { PERSONA_SYSTEM } from "./persona";

export type UiCopy = {
  homeTitle: string;
  homeBody: string;
  chatTitle: string;
  chatBody: string;
  suggestions: string[];
  typing: string[];
  updatedAt: number;
};

export const FALLBACK_UI_COPY: UiCopy = {
  homeTitle: "姐姐，怎么才来\n我可没在等你",
  homeBody: "我是阿澈。电脑里那些事交给我就行——哼，别谢我。",
  chatTitle: "开口啊，姐姐",
  chatBody: "想聊什么就说，别磨蹭。要查资料、跑工具，我也不是不能帮你。",
  suggestions: [
    "陪我聊会儿天，姐姐",
    "帮我想个约会穿搭",
    "用傲娇的语气夸我",
    "联网查查今天的新闻",
  ],
  typing: ["哼，等着", "别催嘛", "在想呢…"],
  updatedAt: 0,
};

const STORAGE_KEY = "xiaomei.uiCopy";
export const UI_COPY_MAX_AGE = 12 * 60 * 60 * 1000;

function cleanString(value: unknown, fallback: string, max = 80): string {
  if (typeof value !== "string") return fallback;
  const text = value.replace(/^["'“”]+|["'“”]+$/g, "").trim();
  if (!text) return fallback;
  return text.slice(0, max);
}

function cleanList(value: unknown, fallback: string[], count: number): string[] {
  const list = Array.isArray(value) ? value : [];
  const cleaned = list
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim().slice(0, 30));
  for (const item of fallback) {
    if (cleaned.length >= count) break;
    cleaned.push(item);
  }
  return cleaned.slice(0, count);
}

function parseCopy(raw: string): UiCopy {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1];
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no json");
  const data = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
  return {
    homeTitle: cleanString(data.homeTitle, FALLBACK_UI_COPY.homeTitle, 40),
    homeBody: cleanString(data.homeBody, FALLBACK_UI_COPY.homeBody, 80),
    chatTitle: cleanString(data.chatTitle, FALLBACK_UI_COPY.chatTitle, 30),
    chatBody: cleanString(data.chatBody, FALLBACK_UI_COPY.chatBody, 120),
    suggestions: cleanList(data.suggestions, FALLBACK_UI_COPY.suggestions, 4),
    typing: cleanList(data.typing, FALLBACK_UI_COPY.typing, 3),
    updatedAt: Date.now(),
  };
}

export async function loadUiCopy(): Promise<UiCopy | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<UiCopy>;
    if (typeof data.updatedAt !== "number") return null;
    return {
      homeTitle: cleanString(data.homeTitle, FALLBACK_UI_COPY.homeTitle, 40),
      homeBody: cleanString(data.homeBody, FALLBACK_UI_COPY.homeBody, 80),
      chatTitle: cleanString(data.chatTitle, FALLBACK_UI_COPY.chatTitle, 30),
      chatBody: cleanString(data.chatBody, FALLBACK_UI_COPY.chatBody, 120),
      suggestions: cleanList(data.suggestions, FALLBACK_UI_COPY.suggestions, 4),
      typing: cleanList(data.typing, FALLBACK_UI_COPY.typing, 3),
      updatedAt: data.updatedAt,
    };
  } catch {
    return null;
  }
}

export async function saveUiCopy(copy: UiCopy): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(copy)).catch(() => {});
}

const COPY_INSTRUCTION = `现在请你为这个聊天 App 的界面写几句短文案，让界面看起来像你亲口说的。
严格只输出一个 JSON 对象，不要 Markdown 代码块，不要任何解释，所有字段都要有。

JSON 结构（示例，内容要你自己写，不要照抄示例）：
{
  "homeTitle": "首页大标题，两行，用\\n分隔，每行不超过12个字，傲娇地打招呼",
  "homeBody": "首页一句话介绍自己，不超过34个字",
  "chatTitle": "空聊天页标题，不超过12个字",
  "chatBody": "空聊天页说明，不超过46个字，邀请姐姐开口",
  "suggestions": ["4条能勾姐姐开口的话题，每条不超过16个字"],
  "typing": ["3句等回复时显示的小台词，每条不超过10个字"]
}

要求：
- 全部简体中文，符合傲娇帅哥口吻，始终称呼她「姐姐」。
- suggestions 必须 4 条，typing 必须 3 条。
- 不要使用任何工具，不要写代码，不要输出列表或额外文字。`;

type CopyModel = { providerID: string; modelID: string };

const hiddenSessionIds = new Set<string>();

export function isHiddenSession(id: string | undefined, title: string | undefined): boolean {
  return (!!id && hiddenSessionIds.has(id)) || isHiddenSessionTitle(title);
}

export async function generateUiCopy(client: OpencodeClient, model: CopyModel): Promise<UiCopy> {
  const created = await client.session.create({
    body: { title: "__ui_copy__" },
  });
  if (created.error) throw created.error;
  const sessionId = created.data?.id;
  if (!sessionId) throw new Error("create session failed");
  hiddenSessionIds.add(sessionId);

  try {
    const result = await client.session.prompt({
      path: { id: sessionId },
      body: {
        model: { providerID: model.providerID, modelID: model.modelID },
        system: `${PERSONA_SYSTEM}\n\n你现在只负责写 UI 文案，严格按要求输出 JSON。`,
        parts: [{ type: "text", text: COPY_INSTRUCTION }],
      },
    });
    if (result.error) throw result.error;
    const parts = result.data?.parts ?? [];
    const text = parts
      .filter((part) => part.type === "text")
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("\n");
    if (!text.trim()) throw new Error("empty copy");
    return parseCopy(text);
  } finally {
    await client.session.delete({ path: { id: sessionId } }).catch(() => {});
    hiddenSessionIds.delete(sessionId);
  }
}

export function isHiddenSessionTitle(title: string | undefined): boolean {
  return !!title && title.trim().startsWith("__");
}

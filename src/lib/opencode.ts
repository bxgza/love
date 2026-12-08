import {
  createOpencodeClient,
  type Model,
  type OpencodeClient,
  type Part,
  type Provider,
  type Session,
  type SessionStatus,
  type ToolPart,
} from "@opencode-ai/sdk/client";
import { base64Encode } from "./base64";
import type { ModelRef, ServerProfile } from "./storage";

export type { Model, OpencodeClient, Part, Provider, Session, SessionStatus, ToolPart };

export type StreamEvent = {
  type: string;
  properties?: Record<string, any>;
};

export type ModelChoice = {
  providerID: string;
  modelID: string;
  provider: Provider;
  model: Model;
};

export function normalizeServerUrl(input: string): string {
  let url = input.trim();
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`;
  url = url.replace(/\/+$/, "");
  url = url.replace(/\/app$/i, "");
  return url;
}

export function authHeaders(profile: ServerProfile, password: string): Record<string, string> {
  if (!password.trim()) return {};
  const username = profile.username.trim() || "opencode";
  return { Authorization: `Basic ${base64Encode(`${username}:${password}`)}` };
}

export function makeClient(profile: ServerProfile, password: string): OpencodeClient {
  return createOpencodeClient({
    baseUrl: normalizeServerUrl(profile.url),
    headers: authHeaders(profile, password),
  });
}

export function hostLabel(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
}

export function isFreeModel(model: Model): boolean {
  return (model.cost?.input ?? 0) === 0 && (model.cost?.output ?? 0) === 0;
}

export function modelKey(ref: ModelRef): string {
  return `${ref.providerID}/${ref.modelID}`;
}

export function findModel(providers: Provider[], ref: ModelRef | null): ModelChoice | null {
  if (!ref) return null;
  const provider = providers.find((item) => item.id === ref.providerID);
  if (!provider) return null;
  const model = provider.models[ref.modelID];
  if (!model) return null;
  return { providerID: provider.id, modelID: model.id, provider, model };
}

export function pickInitialModel(
  providers: Provider[],
  defaults: Record<string, string>,
  pref: ModelRef | null,
): ModelChoice | null {
  const preferred = findModel(providers, pref);
  if (preferred) return preferred;

  for (const provider of providers) {
    const modelID = defaults[provider.id];
    if (modelID && provider.models[modelID]) {
      return {
        providerID: provider.id,
        modelID,
        provider,
        model: provider.models[modelID],
      };
    }
  }

  for (const provider of providers) {
    const free = Object.values(provider.models).find(isFreeModel);
    if (free) {
      return { providerID: provider.id, modelID: free.id, provider, model: free };
    }
  }

  const provider = providers[0];
  const model = provider ? Object.values(provider.models)[0] : undefined;
  if (!provider || !model) return null;
  return { providerID: provider.id, modelID: model.id, provider, model };
}

export function providerName(provider: Provider): string {
  const names: Record<string, string> = {
    opencode: "OpenCode",
    deepseek: "DeepSeek",
    anthropic: "Claude",
    openai: "OpenAI",
    google: "Gemini",
    openrouter: "OpenRouter",
    groq: "Groq",
    ollama: "Ollama",
    "github-copilot": "Copilot",
  };
  return names[provider.id] ?? provider.name ?? provider.id;
}

export function prettyModelName(model: Model): string {
  return model.name || model.id;
}

export function sessionTitle(session: Session | undefined): string {
  const title = session?.title?.trim();
  if (!title) return "新对话";
  return title;
}

export function projectLabel(directory: string | undefined): string {
  if (!directory) return "默认项目";
  const parts = directory.split(/[\\/]+/).filter(Boolean);
  return parts[parts.length - 1] ?? directory;
}

export function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 60_000) return "刚刚";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  const date = new Date(timestamp);
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  return sameYear
    ? `${date.getMonth() + 1}月${date.getDate()}日`
    : `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

export function dateBucket(timestamp: number): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (timestamp >= startOfToday) return "今天";
  if (timestamp >= startOfToday - 86_400_000) return "昨天";
  if (timestamp >= startOfToday - 7 * 86_400_000) return "最近 7 天";
  return "更早";
}

const URL_PATTERN = /https?:\/\/[^\s"'<>`)\]}]+/g;

export function extractUrls(text: string): string[] {
  const found = text.match(URL_PATTERN) ?? [];
  return found.map((url) => url.replace(/[.,;:!?]+$/, ""));
}

export function toolLinks(part: ToolPart): string[] {
  const chunks: string[] = [];
  if (part.state.status === "completed") {
    chunks.push(part.state.output);
    chunks.push(JSON.stringify(part.state.metadata ?? {}));
  }
  const urls = chunks.flatMap(extractUrls);
  const seen = new Set<string>();
  return urls.filter((url) => {
    const key = url.replace(/[#?].*$/, "");
    if (seen.has(key)) return false;
    seen.add(key);
    return !/^https?:\/\/(127\.0\.0\.1|localhost)/i.test(url);
  }).slice(0, 8);
}

export const TOOL_META: Record<string, { label: string; icon: string; verb: string }> = {
  bash: { label: "运行命令", icon: "terminal-outline", verb: "正在电脑上执行命令" },
  shell: { label: "运行命令", icon: "terminal-outline", verb: "正在电脑上执行命令" },
  read: { label: "读取文件", icon: "document-text-outline", verb: "正在读取文件" },
  write: { label: "写入文件", icon: "create-outline", verb: "正在写入文件" },
  edit: { label: "修改文件", icon: "pencil-outline", verb: "正在修改文件" },
  patch: { label: "应用补丁", icon: "git-merge-outline", verb: "正在应用补丁" },
  glob: { label: "查找文件", icon: "folder-open-outline", verb: "正在查找文件" },
  grep: { label: "搜索代码", icon: "search-outline", verb: "正在搜索代码" },
  webfetch: { label: "读取网页", icon: "globe-outline", verb: "正在打开网页" },
  websearch: { label: "联网搜索", icon: "sparkles-outline", verb: "正在联网搜索" },
  task: { label: "子任务", icon: "git-branch-outline", verb: "正在处理子任务" },
  todowrite: { label: "更新计划", icon: "list-outline", verb: "正在更新计划" },
  todoread: { label: "查看计划", icon: "list-outline", verb: "正在查看计划" },
  skill: { label: "加载技能", icon: "flash-outline", verb: "正在加载技能" },
  question: { label: "向你提问", icon: "help-circle-outline", verb: "有问题想问你" },
  list: { label: "列出目录", icon: "folder-outline", verb: "正在查看目录" },
  generate_image: { label: "生成图片", icon: "image-outline", verb: "正在生成图片" },
};

export function toolMeta(name: string) {
  return TOOL_META[name] ?? { label: name, icon: "build-outline", verb: `正在执行 ${name}` };
}

export function toolSummary(part: ToolPart): string {
  const input = part.state.input ?? {};
  const value =
    input.command ??
    input.path ??
    input.filePath ??
    input.pattern ??
    input.query ??
    input.url ??
    input.prompt ??
    input.description;
  if (typeof value === "string" && value.trim()) {
    return value.trim().replace(/\s+/g, " ").slice(0, 140);
  }
  if (part.state.status === "completed" && part.state.title) return part.state.title;
  return toolMeta(part.tool).label;
}

export function partText(part: Part): string {
  return part.type === "text" ? part.text : "";
}

export function errorText(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (typeof error === "object") {
    const record = error as Record<string, any>;
    if (typeof record.message === "string") return record.message;
    if (record.data?.message) return String(record.data.message);
    if (record.name) return String(record.name);
    try {
      return JSON.stringify(error);
    } catch {
      return "未知错误";
    }
  }
  return String(error);
}

export function friendlyConnectionError(error: unknown): string {
  const text = errorText(error);
  if (/401|unauthorized/i.test(text)) return "认证失败，请检查服务器密码";
  if (/Network request failed|Failed to fetch|Unable to resolve host|ECONNREFUSED/i.test(text)) {
    return "连不上服务器，请确认手机和电脑在同一 Wi-Fi，且地址端口正确";
  }
  if (/timeout|timed out/i.test(text)) return "连接超时，请检查电脑防火墙是否放行端口";
  return text || "连接失败";
}

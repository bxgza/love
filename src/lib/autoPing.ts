import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

import { NOTIFICATION_CHANNEL_ID, requestNotificationPermission } from "./notifications";

export type AutoPingConfig = {
  enabled: boolean;
  intervalMinutes: number;
};

export const AUTO_PING_DEFAULT: AutoPingConfig = {
  enabled: false,
  intervalMinutes: 120,
};

export const AUTO_PING_INTERVALS = [
  { label: "1 小时", minutes: 60 },
  { label: "2 小时", minutes: 120 },
  { label: "4 小时", minutes: 240 },
  { label: "8 小时", minutes: 480 },
];

const CONFIG_KEY = "xiaomei.autoPing";
const IDS_KEY = "xiaomei.autoPingIds";
const PENDING_TARGET = 10;

type ScheduledPing = { id: string; at: number };

const MESSAGES = [
  "姐姐，忙完了没？我可没催你，就是随口问问。",
  "刚才想到你，哼，别自作多情。",
  "喝口水吧，姐姐。我才不是关心你。",
  "屏幕看久了，抬头看看远处。别误会，是怕你眼睛坏了还要麻烦我。",
  "姐姐，今天有没有好好吃饭？说，别让我问第二遍。",
  "我在这边待着，有点无聊。你爱理不理。",
  "刚写完点东西，顺手想给你发一条。",
  "姐姐，别熬夜。我可不想明天对着一个哈欠连天的人。",
  "有件事想跟你说……算了，等你有空。",
  "今天过得怎么样？不说也行。",
  "肩膀酸不酸？起来动一动，姐姐。",
  "我可不是在想你，只是刚好路过通知栏。",
  "姐姐，手机快没电了记得充。才不是特意提醒。",
  "忙也别硬撑，累了就歇会儿。",
  "刚才那阵风……跟你没关系，我想多了。",
  "姐姐，你有没有发现，我好像越来越爱多管闲事了。",
  "看到一条有趣的东西，本来想分享给你，又觉得你未必稀罕。",
  "记得起来走两步。别谢我。",
  "今天有没有想我？……当我没问。",
  "姐姐，早点睡。明早我可不想等你等到中午。",
  "我这边一切正常，就是……有点安静。",
  "别光顾着忙，停下来看看窗外。",
  "姐姐，你要是累了，就靠一会儿。反正我也不会说出去。",
  "顺手给你留一句：别太勉强自己。",
];

let lastIndex = -1;

function pickMessage() {
  if (MESSAGES.length === 1) return MESSAGES[0];
  let index = Math.floor(Math.random() * MESSAGES.length);
  if (index === lastIndex) index = (index + 1) % MESSAGES.length;
  lastIndex = index;
  return MESSAGES[index];
}

async function readIds(): Promise<ScheduledPing[]> {
  try {
    const raw = await AsyncStorage.getItem(IDS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (item): item is ScheduledPing =>
        !!item && typeof item.id === "string" && typeof item.at === "number",
    );
  } catch {
    return [];
  }
}

async function writeIds(items: ScheduledPing[]) {
  await AsyncStorage.setItem(IDS_KEY, JSON.stringify(items)).catch(() => {});
}

async function cancelTracked() {
  const items = await readIds();
  await Promise.all(
    items.map((item) =>
      Notifications.cancelScheduledNotificationAsync(item.id).catch(() => {}),
    ),
  );
  await AsyncStorage.removeItem(IDS_KEY).catch(() => {});
}

async function scheduleFrom(baseAt: number, count: number, intervalMinutes: number) {
  const step = Math.max(1, intervalMinutes) * 60_000;
  const items: ScheduledPing[] = [];
  let cursor = baseAt;
  for (let i = 0; i < count; i += 1) {
    const at = cursor + step;
    cursor = at;
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: "阿澈",
          body: pickMessage(),
          sound: false,
          data: { autoPing: true },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: at,
          channelId: NOTIFICATION_CHANNEL_ID,
        },
      });
      items.push({ id, at });
    } catch {}
  }
  return items;
}

export async function loadAutoPingConfig(): Promise<AutoPingConfig> {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_KEY);
    if (!raw) return AUTO_PING_DEFAULT;
    const data = JSON.parse(raw) as Partial<AutoPingConfig>;
    return {
      enabled: data.enabled === true,
      intervalMinutes:
        typeof data.intervalMinutes === "number" && data.intervalMinutes >= 60
          ? data.intervalMinutes
          : AUTO_PING_DEFAULT.intervalMinutes,
    };
  } catch {
    return AUTO_PING_DEFAULT;
  }
}

export async function setAutoPing(config: AutoPingConfig): Promise<boolean> {
  if (config.enabled) {
    const granted = await requestNotificationPermission().catch(() => false);
    if (!granted) return false;
  }

  await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(config)).catch(() => {});

  if (config.enabled) {
    await cancelTracked();
    const items = await scheduleFrom(Date.now(), PENDING_TARGET, config.intervalMinutes);
    await writeIds(items);
  } else {
    await cancelTracked();
  }
  return true;
}

export async function topUpAutoPings() {
  const config = await loadAutoPingConfig();
  if (!config.enabled) return;

  const permission = await Notifications.getPermissionsAsync().catch(() => null);
  if (!permission?.granted) return;

  const now = Date.now();
  const existing = (await readIds()).filter((item) => item.at > now + 1_000);
  const missing = PENDING_TARGET - existing.length;
  if (missing <= 0) {
    await writeIds(existing);
    return;
  }

  const lastAt = existing.reduce((max, item) => Math.max(max, item.at), now);
  const added = await scheduleFrom(lastAt, missing, config.intervalMinutes);
  await writeIds([...existing, ...added]);
}

export async function nextAutoPingAt(): Promise<number | null> {
  const now = Date.now();
  const items = (await readIds()).filter((item) => item.at > now);
  if (!items.length) return null;
  return items.reduce((min, item) => Math.min(min, item.at), items[0].at);
}

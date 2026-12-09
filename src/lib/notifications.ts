import AsyncStorage from "@react-native-async-storage/async-storage";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const STORAGE_KEY = "xiaomei.notifications";
export const NOTIFICATION_CHANNEL_ID = "default";

let enabled = false;

export async function loadNotificationPreference() {
  try {
    enabled = (await AsyncStorage.getItem(STORAGE_KEY)) === "on";
  } catch {
    enabled = false;
  }
  return enabled;
}

export async function setupNotifications() {
  await loadNotificationPreference();

  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const autoPing = notification.request.content.data?.autoPing === true;
      return {
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: autoPing,
        shouldShowList: true,
      };
    },
  });

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: "阿澈的消息",
      importance: AndroidImportance.DEFAULT,
      lightColor: "#F2708A",
    }).catch(() => {});
  }
}

export async function requestNotificationPermission() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function setNotificationsEnabled(next: boolean) {
  if (next) {
    const granted = await requestNotificationPermission().catch(() => false);
    if (!granted) return false;
  }
  enabled = next;
  await AsyncStorage.setItem(STORAGE_KEY, next ? "on" : "off").catch(() => {});
  return true;
}

async function present(title: string, body: string, sessionId: string) {
  if (!enabled) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: false, data: { sessionId } },
      trigger: null,
    });
  } catch {}
}

export function notifySessionDone(sessionId: string, sessionTitle: string) {
  return present(sessionTitle, "阿澈把回复写好了，点开看看。", sessionId);
}

export function notifyPermission(sessionId: string, request: string, sessionTitle: string) {
  return present(
    `${sessionTitle} · 需要你的允许`,
    request || "有一个操作需要你确认。",
    sessionId,
  );
}

export function notifySessionError(sessionId: string, message: string, sessionTitle: string) {
  return present(`${sessionTitle} · 出错了`, message || "模型返回了错误。", sessionId);
}

export async function clearDeliveredNotifications() {
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
}

export function onNotificationTap(handler: (sessionId: string) => void) {
  const redirect = (response: Notifications.NotificationResponse | null) => {
    const sessionId = response?.notification.request.content.data?.sessionId;
    if (typeof sessionId === "string" && sessionId) handler(sessionId);
  };

  redirect(Notifications.getLastNotificationResponse());
  Notifications.clearLastNotificationResponse();

  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    redirect(response);
    Notifications.clearLastNotificationResponse();
  });

  return () => subscription.remove();
}

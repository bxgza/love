import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

export type ServerProfile = {
  id: string;
  name: string;
  url: string;
  username: string;
};

const SERVERS_KEY = "xiaomei.servers";
const ACTIVE_KEY = "xiaomei.activeServer";
const MODEL_KEY = "xiaomei.model";
const SECRET_PREFIX = "xiaomei_secret_";

function secretKey(id: string) {
  return `${SECRET_PREFIX}${id}`;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function makeId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function loadServers() {
  return readJson<ServerProfile[]>(SERVERS_KEY, []);
}

export async function saveServers(servers: ServerProfile[]) {
  await AsyncStorage.setItem(SERVERS_KEY, JSON.stringify(servers));
}

export async function loadActiveServerId() {
  return AsyncStorage.getItem(ACTIVE_KEY);
}

export async function saveActiveServerId(id: string | null) {
  if (!id) {
    await AsyncStorage.removeItem(ACTIVE_KEY);
    return;
  }
  await AsyncStorage.setItem(ACTIVE_KEY, id);
}

export async function loadSecret(id: string): Promise<string> {
  try {
    return (await SecureStore.getItemAsync(secretKey(id))) ?? "";
  } catch {
    return (await AsyncStorage.getItem(secretKey(id))) ?? "";
  }
}

export async function saveSecret(id: string, secret: string) {
  const value = secret.trim();
  try {
    if (!value) {
      await SecureStore.deleteItemAsync(secretKey(id));
      return;
    }
    await SecureStore.setItemAsync(secretKey(id), value);
  } catch {
    if (!value) {
      await AsyncStorage.removeItem(secretKey(id));
      return;
    }
    await AsyncStorage.setItem(secretKey(id), value);
  }
}

export async function deleteSecret(id: string) {
  try {
    await SecureStore.deleteItemAsync(secretKey(id));
  } catch {
    await AsyncStorage.removeItem(secretKey(id));
  }
}

export type ModelRef = { providerID: string; modelID: string };

export async function loadModelPref(serverId: string): Promise<ModelRef | null> {
  const map = await readJson<Record<string, ModelRef>>(MODEL_KEY, {});
  return map[serverId] ?? null;
}

export async function saveModelPref(serverId: string, model: ModelRef) {
  const map = await readJson<Record<string, ModelRef>>(MODEL_KEY, {});
  map[serverId] = model;
  await AsyncStorage.setItem(MODEL_KEY, JSON.stringify(map));
}

import EventSource from "react-native-sse";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  Permission,
  Project,
  Provider,
  Session,
  SessionStatus,
} from "@opencode-ai/sdk/client";
import { AppState } from "react-native";
import {
  clearDeliveredNotifications,
  notifyPermission,
  notifySessionDone,
  notifySessionError,
  setupNotifications,
} from "../lib/notifications";
import { topUpAutoPings } from "../lib/autoPing";
import {
  authHeaders,
  errorText,
  findModel,
  friendlyConnectionError,
  hostLabel,
  makeClient,
  normalizeServerUrl,
  pickInitialModel,
  sessionTitle,
  type ModelChoice,
  type OpencodeClient,
  type StreamEvent,
} from "../lib/opencode";
import {
  FALLBACK_UI_COPY,
  UI_COPY_MAX_AGE,
  generateUiCopy,
  isHiddenSessionTitle,
  loadUiCopy,
  saveUiCopy,
  type UiCopy,
} from "../lib/aiCopy";
import {
  deleteSecret,
  loadActiveServerId,
  loadModelPref,
  loadSecret,
  loadServers,
  makeId,
  saveActiveServerId,
  saveModelPref,
  saveSecret,
  saveServers,
  type ModelRef,
  type ServerProfile,
} from "../lib/storage";

export type ConnectionState = "idle" | "connecting" | "connected" | "reconnecting" | "error";

export type ServerInput = {
  id?: string;
  name: string;
  url: string;
  username: string;
  password?: string;
};

export type TestResult = {
  ok: boolean;
  latencyMs: number;
  providers: number;
  models: number;
  projects: number;
  error?: string;
};

type AppValue = {
  ready: boolean;
  servers: ServerProfile[];
  activeServer: ServerProfile | null;
  client: OpencodeClient | null;
  connection: ConnectionState;
  connectionError: string;
  providers: Provider[];
  defaultModels: Record<string, string>;
  projects: Project[];
  sessions: Session[];
  sessionStatus: Record<string, SessionStatus>;
  uiCopy: UiCopy;
  modelsLoading: boolean;
  sessionsLoading: boolean;
  currentModel: ModelChoice | null;
  selectModel: (choice: ModelChoice) => void;
  refreshAll: () => Promise<void>;
  refreshSessions: () => Promise<void>;
  refreshProjects: () => Promise<void>;
  refreshProviders: () => Promise<void>;
  refreshUiCopy: () => Promise<void>;
  testConnection: (url: string, username: string, password: string) => Promise<TestResult>;
  saveServer: (input: ServerInput) => Promise<ServerProfile>;
  removeServer: (id: string) => Promise<void>;
  selectServer: (id: string) => Promise<void>;
  subscribe: (listener: (event: StreamEvent) => void) => () => void;
};

const AppContext = createContext<AppValue | null>(null);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function sortSessions(list: Session[]): Session[] {
  return [...list].sort((a, b) => b.time.updated - a.time.updated);
}

function upsertSession(list: Session[], next: Session): Session[] {
  const filtered = list.filter((item) => item.id !== next.id);
  return sortSessions([next, ...filtered]);
}

async function checkServer(url: string, username: string, password: string) {
  const started = Date.now();
  const profile: ServerProfile = {
    id: "probe",
    name: "probe",
    url: normalizeServerUrl(url),
    username: username || "opencode",
  };
  const probe = makeClient(profile, password);
  const providers = await withTimeout(probe.config.providers(), 12_000);
  if (providers.error) throw providers.error;
  const data = providers.data;
  if (!data) throw new Error("empty response");
  let projectCount = 0;
  try {
    const projects = await withTimeout(probe.project.list(), 8_000);
    projectCount = projects.data?.length ?? 0;
  } catch {
    projectCount = 0;
  }
  return {
    latencyMs: Date.now() - started,
    providers: data.providers.length,
    models: data.providers.reduce((total, item) => total + Object.keys(item.models).length, 0),
    projects: projectCount,
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [servers, setServers] = useState<ServerProfile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("idle");
  const [connectionError, setConnectionError] = useState("");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [defaultModels, setDefaultModels] = useState<Record<string, string>>({});
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionStatus, setSessionStatus] = useState<Record<string, SessionStatus>>({});
  const [modelsLoading, setModelsLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [modelRef, setModelRef] = useState<ModelRef | null>(null);
  const [uiCopy, setUiCopy] = useState<UiCopy>(FALLBACK_UI_COPY);
  const [uiCopyReady, setUiCopyReady] = useState(false);
  const modelPrefRef = useRef<ModelRef | null>(null);
  const uiCopyBusyRef = useRef(false);
  const listenersRef = useRef<Set<(event: StreamEvent) => void>>(new Set());
  const bootTokenRef = useRef(0);
  const statusRef = useRef<Record<string, SessionStatus>>({});
  const sessionsRef = useRef<Session[]>([]);
  const appStateRef = useRef(AppState.currentState);

  const activeServer = useMemo(
    () => servers.find((item) => item.id === activeId) ?? null,
    [servers, activeId],
  );

  const client = useMemo(() => {
    if (!activeServer || secret === null) return null;
    return makeClient(activeServer, secret);
  }, [activeServer, secret]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const stored = await loadServers();
      const storedActive = await loadActiveServerId();
      if (!alive) return;
      setServers(stored);
      if (storedActive && stored.some((item) => item.id === storedActive)) {
        setActiveId(storedActive);
      } else {
        setActiveId(stored[0]?.id ?? null);
      }
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void loadUiCopy()
      .then((cached) => {
        if (alive && cached) setUiCopy(cached);
      })
      .finally(() => {
        if (alive) setUiCopyReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    void setupNotifications().then(() => topUpAutoPings());
    const subscription = AppState.addEventListener("change", (state) => {
      appStateRef.current = state;
      if (state === "active") {
        void clearDeliveredNotifications();
        void topUpAutoPings();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  useEffect(() => {
    let alive = true;
    if (!activeId) {
      setSecret(null);
      setModelRef(null);
      return;
    }
    setSecret(null);
    setProviders([]);
    setSessions([]);
    setProjects([]);
    setSessionStatus({});
    statusRef.current = {};
    setConnection("connecting");
    setConnectionError("");
    Promise.all([loadSecret(activeId), loadModelPref(activeId)]).then(([value, pref]) => {
      if (!alive) return;
      modelPrefRef.current = pref;
      setModelRef(pref);
      setSecret(value);
    });
    return () => {
      alive = false;
    };
  }, [activeId]);

  const refreshProviders = useCallback(async () => {
    if (!client) return;
    setModelsLoading(true);
    try {
      const res = await withTimeout(client.config.providers(), 12_000);
      if (res.error) throw res.error;
      const data = res.data;
      if (!data) throw new Error("empty providers response");
      setProviders(data.providers);
      setDefaultModels(data.default ?? {});
      setConnection("connected");
      setConnectionError("");
    } catch (error) {
      setConnectionError(friendlyConnectionError(error));
    } finally {
      setModelsLoading(false);
    }
  }, [client]);

  const refreshSessions = useCallback(async () => {
    if (!client) return;
    setSessionsLoading(true);
    try {
      const res = await withTimeout(client.session.list(), 15_000);
      if (res.error) throw res.error;
      if (res.data) setSessions(sortSessions(res.data));
    } catch (error) {
      setConnectionError(friendlyConnectionError(error));
    } finally {
      setSessionsLoading(false);
    }
  }, [client]);

  const refreshProjects = useCallback(async () => {
    if (!client) return;
    try {
      const res = await withTimeout(client.project.list(), 10_000);
      if (res.data) setProjects(res.data);
    } catch {
      setProjects([]);
    }
  }, [client]);

  const bootstrap = useCallback(async () => {
    if (!client) return;
    const token = ++bootTokenRef.current;
    setConnection("connecting");
    setConnectionError("");
    try {
      const res = await withTimeout(client.config.providers(), 12_000);
      if (token !== bootTokenRef.current) return;
      if (res.error) throw res.error;
      const data = res.data;
      if (!data) throw new Error("empty providers response");
      setProviders(data.providers);
      setDefaultModels(data.default ?? {});
      setConnection("connected");
      void refreshSessions();
      void refreshProjects();
    } catch (error) {
      if (token !== bootTokenRef.current) return;
      setConnection("error");
      setConnectionError(friendlyConnectionError(error));
    }
  }, [client, refreshSessions, refreshProjects]);

  useEffect(() => {
    if (!client) return;
    void bootstrap();
  }, [client, bootstrap]);

  const refreshAll = useCallback(async () => {
    await bootstrap();
    await Promise.all([refreshSessions(), refreshProjects()]);
  }, [bootstrap, refreshSessions, refreshProjects]);

  useEffect(() => {
    if (!providers.length) return;
    const valid = findModel(providers, modelRef);
    if (valid) return;
    const initial = pickInitialModel(providers, defaultModels, modelRef ?? modelPrefRef.current);
    if (initial) {
      setModelRef({ providerID: initial.providerID, modelID: initial.modelID });
    }
  }, [providers, defaultModels, modelRef]);

  const selectModel = useCallback(
    (choice: ModelChoice) => {
      const ref = { providerID: choice.providerID, modelID: choice.modelID };
      setModelRef(ref);
      modelPrefRef.current = ref;
      if (activeId) void saveModelPref(activeId, ref);
    },
    [activeId],
  );

  const currentModel = useMemo(() => {
    if (!providers.length) return null;
    return findModel(providers, modelRef) ?? pickInitialModel(providers, defaultModels, modelRef);
  }, [providers, defaultModels, modelRef]);

  const refreshUiCopy = useCallback(async () => {
    if (!client || !currentModel || uiCopyBusyRef.current) return;
    uiCopyBusyRef.current = true;
    try {
      const next = await generateUiCopy(client, currentModel);
      setUiCopy(next);
      await saveUiCopy(next);
    } catch {
    } finally {
      uiCopyBusyRef.current = false;
    }
  }, [client, currentModel]);

  useEffect(() => {
    if (!uiCopyReady || !client || !currentModel || connection !== "connected") return;
    if (uiCopyBusyRef.current) return;
    if (uiCopy.updatedAt && Date.now() - uiCopy.updatedAt < UI_COPY_MAX_AGE) return;
    uiCopyBusyRef.current = true;
    generateUiCopy(client, currentModel)
      .then((next) => {
        setUiCopy(next);
        void saveUiCopy(next);
      })
      .catch(() => {})
      .finally(() => {
        uiCopyBusyRef.current = false;
      });
  }, [uiCopyReady, client, currentModel, connection, uiCopy.updatedAt]);

  const subscribe = useCallback((listener: (event: StreamEvent) => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const titleOf = useCallback((sessionID: string) => {
    const session = sessionsRef.current.find((item) => item.id === sessionID);
    return sessionTitle(session);
  }, []);

  const handleEvent = useCallback(
    (event: StreamEvent) => {
      const props = event.properties ?? {};
      const background = appStateRef.current !== "active";
      if (event.type === "session.created" || event.type === "session.updated") {
        const info = props.info as Session | undefined;
        if (info?.id) {
          setSessions((prev) => upsertSession(prev, info));
          if (info.parentID) {
            setSessions((prev) => prev.filter((item) => item.id !== info.id));
          }
        }
      } else if (event.type === "session.deleted") {
        const info = props.info as Session | undefined;
        if (info?.id) setSessions((prev) => prev.filter((item) => item.id !== info.id));
      } else if (event.type === "session.status") {
        if (props.sessionID && props.status) {
          statusRef.current = { ...statusRef.current, [props.sessionID]: props.status };
          setSessionStatus(statusRef.current);
        }
      } else if (event.type === "session.idle") {
        const sessionID: string | undefined = props.sessionID;
        if (sessionID) {
          const previous = statusRef.current[sessionID];
          const sidTitle = titleOf(sessionID);
          statusRef.current = { ...statusRef.current, [sessionID]: { type: "idle" } };
          setSessionStatus(statusRef.current);
          if (
            background &&
            !isHiddenSessionTitle(sidTitle) &&
            (previous?.type === "busy" || previous?.type === "retry")
          ) {
            void notifySessionDone(sessionID, sidTitle);
          }
        }
      } else if (event.type === "permission.updated") {
        const request = props as Permission;
        if (background && request?.id && request.sessionID) {
          const sidTitle = titleOf(request.sessionID);
          if (!isHiddenSessionTitle(sidTitle)) {
            void notifyPermission(request.sessionID, request.title ?? "", sidTitle);
          }
        }
      } else if (event.type === "session.error") {
        const sessionID: string | undefined = props.sessionID;
        if (background && sessionID) {
          const sidTitle = titleOf(sessionID);
          if (!isHiddenSessionTitle(sidTitle)) {
            void notifySessionError(sessionID, errorText(props.error), sidTitle);
          }
        }
      }
      listenersRef.current.forEach((listener) => {
        try {
          listener(event);
        } catch {}
      });
    },
    [titleOf],
  );

  useEffect(() => {
    if (!client || !activeServer || secret === null) return;
    const url = `${normalizeServerUrl(activeServer.url)}/event`;
    const source = new EventSource(url, {
      headers: authHeaders(activeServer, secret),
      pollingInterval: 4000,
      timeout: 0,
    } as any);
    let opened = false;
    source.addEventListener("open", () => {
      setConnection("connected");
      setConnectionError("");
      if (opened) void refreshSessions();
      opened = true;
    });
    source.addEventListener("message", (event: any) => {
      if (!event?.data) return;
      try {
        handleEvent(JSON.parse(event.data) as StreamEvent);
      } catch {}
    });
    source.addEventListener("error", () => {
      setConnection((prev) => (prev === "connected" ? "reconnecting" : "error"));
      setConnectionError("实时连接断开，正在自动重连…");
    });
    return () => {
      try {
        source.removeAllEventListeners();
        source.close();
      } catch {}
    };
  }, [client, activeServer, secret, handleEvent, refreshSessions]);

  const testConnection = useCallback(
    async (url: string, username: string, password: string): Promise<TestResult> => {
      try {
        const result = await checkServer(url, username, password);
        return { ok: true, ...result };
      } catch (error) {
        return {
          ok: false,
          latencyMs: 0,
          providers: 0,
          models: 0,
          projects: 0,
          error: friendlyConnectionError(error),
        };
      }
    },
    [],
  );

  const saveServer = useCallback(
    async (input: ServerInput): Promise<ServerProfile> => {
      const normalized = normalizeServerUrl(input.url);
      if (!normalized) throw new Error("请填写服务器地址");
      const username = input.username.trim() || "opencode";
      const id = input.id ?? makeId();
      const profile: ServerProfile = {
        id,
        name: input.name.trim() || hostLabel(normalized),
        url: normalized,
        username,
      };

      let password = input.password;
      if (password === undefined) {
        password = await loadSecret(id);
      }
      const check = await checkServer(normalized, username, password ?? "");
      if (!check.providers) throw new Error("服务器没有返回可用模型");

      const nextServers = [...servers.filter((item) => item.id !== id), profile];
      setServers(nextServers);
      await saveServers(nextServers);
      if (password !== undefined) await saveSecret(id, password);
      setActiveId(id);
      await saveActiveServerId(id);
      return profile;
    },
    [servers],
  );

  const removeServer = useCallback(
    async (id: string) => {
      const nextServers = servers.filter((item) => item.id !== id);
      setServers(nextServers);
      await saveServers(nextServers);
      await deleteSecret(id);
      if (activeId === id) {
        const nextActive = nextServers[0]?.id ?? null;
        setActiveId(nextActive);
        await saveActiveServerId(nextActive);
      }
    },
    [servers, activeId],
  );

  const selectServer = useCallback(async (id: string) => {
    setActiveId(id);
    await saveActiveServerId(id);
  }, []);

  const value = useMemo<AppValue>(
    () => ({
      ready,
      servers,
      activeServer,
      client,
      connection,
      connectionError,
      providers,
      defaultModels,
      projects,
      sessions,
      sessionStatus,
      uiCopy,
      modelsLoading,
      sessionsLoading,
      currentModel,
      selectModel,
      refreshAll,
      refreshSessions,
      refreshProjects,
      refreshProviders,
      refreshUiCopy,
      testConnection,
      saveServer,
      removeServer,
      selectServer,
      subscribe,
    }),
    [
      ready,
      servers,
      activeServer,
      client,
      connection,
      connectionError,
      providers,
      defaultModels,
      projects,
      sessions,
      sessionStatus,
      uiCopy,
      modelsLoading,
      sessionsLoading,
      currentModel,
      selectModel,
      refreshAll,
      refreshSessions,
      refreshProjects,
      refreshProviders,
      refreshUiCopy,
      testConnection,
      saveServer,
      removeServer,
      selectServer,
      subscribe,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}

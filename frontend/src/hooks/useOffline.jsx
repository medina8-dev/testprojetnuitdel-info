import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";

const CACHE_KEY = "explorer_assist_offline_snapshot";
const QUEUE_KEY = "explorer_assist_offline_queue";

const OfflineContext = createContext(null);

export function OfflineProvider({ children }) {
  const [browserOnline, setBrowserOnline] = useState(() => navigator.onLine);
  const [backendReachable, setBackendReachable] = useState(true);
  const [manualOffline, setManualOffline] = useState(false);
  const [queuedActions, setQueuedActions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [syncing, setSyncing] = useState(false);

  const isOffline = !browserOnline || !backendReachable || manualOffline;

  const checkBackend = useCallback(async () => {
    if (!navigator.onLine) {
      setBackendReachable(false);
      return false;
    }
    try {
      await api.get("/ping/");
      setBackendReachable(true);
      return true;
    } catch {
      setBackendReachable(false);
      return false;
    }
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setBrowserOnline(true);
      checkBackend();
    };
    const onOffline = () => {
      setBrowserOnline(false);
      setBackendReachable(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    checkBackend();
    const timer = setInterval(checkBackend, 25000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(timer);
    };
  }, [checkBackend]);

  const saveSnapshot = useCallback((cockpitData) => {
    if (!cockpitData) return;
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: new Date().toISOString(), data: cockpitData })
    );
  }, []);

  const loadSnapshot = useCallback(() => {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const enqueueAction = useCallback((actionItem) => {
    setQueuedActions((prev) => {
      const next = [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          createdAt: new Date().toISOString(),
          ...actionItem,
        },
      ];
      localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const syncQueue = useCallback(async () => {
    if (isOffline || queuedActions.length === 0 || syncing) return { synced: 0, failed: 0 };
    setSyncing(true);
    let synced = 0;
    const remaining = [];
    for (const item of queuedActions) {
      try {
        await api({
          method: item.method || "post",
          url: item.url,
          data: item.payload,
        });
        synced += 1;
      } catch {
        remaining.push(item);
      }
    }
    setQueuedActions(remaining);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
    setSyncing(false);
    return { synced, failed: remaining.length };
  }, [isOffline, queuedActions, syncing]);

  const value = useMemo(
    () => ({
      isOffline,
      browserOnline,
      backendReachable,
      manualOffline,
      setManualOffline,
      checkBackend,
      saveSnapshot,
      loadSnapshot,
      queuedActions,
      enqueueAction,
      syncQueue,
      syncing,
    }),
    [
      isOffline,
      browserOnline,
      backendReachable,
      manualOffline,
      checkBackend,
      saveSnapshot,
      loadSnapshot,
      queuedActions,
      enqueueAction,
      syncQueue,
      syncing,
    ]
  );

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error("useOffline doit être utilisé dans OfflineProvider");
  return ctx;
}

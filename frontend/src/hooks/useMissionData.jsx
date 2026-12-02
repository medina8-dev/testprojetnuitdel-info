import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, { extractApiError } from "../services/api";
import { useAuth } from "./useAuth";
import { useOffline } from "./useOffline";

const MissionContext = createContext(null);

export function MissionProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const { isOffline, saveSnapshot, loadSnapshot } = useOffline();
  const [missions, setMissions] = useState([]);
  const [selectedMissionId, setSelectedMissionId] = useState(null);
  const [cockpit, setCockpit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fromCache, setFromCache] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  // true quand le backend répond mais qu'aucune mission n'existe en base
  const [noMission, setNoMission] = useState(false);

  const fetchCockpit = useCallback(
    async (missionId = selectedMissionId) => {
      if (!isAuthenticated) return;
      setLoading(true);
      setError("");

      if (isOffline) {
        const snap = loadSnapshot();
        if (snap?.data) {
          setCockpit(snap.data);
          setFromCache(true);
          setLastSyncedAt(snap.savedAt);
        } else {
          setError("Mode hors connexion : aucune sauvegarde locale disponible.");
        }
        setLoading(false);
        return;
      }

      try {
        const query = missionId ? `?mission=${missionId}` : "";
        const [cockpitRes, listRes] = await Promise.all([
          api.get(`/missions/cockpit/${query}`),
          api.get("/missions/list/"),
        ]);
        setCockpit(cockpitRes.data);
        setNoMission(false);
        const list = Array.isArray(listRes.data) ? listRes.data : listRes.data?.results || [];
        setMissions(list);
        if (!missionId && cockpitRes.data?.mission?.id) {
          setSelectedMissionId(cockpitRes.data.mission.id);
        }
        setFromCache(false);
        const nowIso = new Date().toISOString();
        setLastSyncedAt(nowIso);
        saveSnapshot(cockpitRes.data);
      } catch (err) {
        if (err?.response?.status === 404 && err.response.data?.code === "no_mission") {
          // Base vide : on n'affiche pas un vieux cache d'une autre base
          setCockpit(null);
          setMissions([]);
          setNoMission(true);
          setError(extractApiError(err, "Aucune mission disponible."));
          return;
        }
        if (err?.response?.status === 404 && missionId) {
          // Mission sélectionnée supprimée : on revient à la mission par défaut
          setSelectedMissionId(null);
          return;
        }
        const snap = loadSnapshot();
        if (snap?.data) {
          setCockpit(snap.data);
          setFromCache(true);
          setLastSyncedAt(snap.savedAt);
        } else {
          setError(extractApiError(err, "Impossible de charger les données de mission."));
        }
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, isOffline, loadSnapshot, saveSnapshot, selectedMissionId]
  );

  useEffect(() => {
    if (isAuthenticated) {
      fetchCockpit();
    } else {
      setCockpit(null);
      setMissions([]);
      setNoMission(false);
    }
  }, [isAuthenticated, fetchCockpit]);

  const bootstrapDemo = useCallback(async () => {
    try {
      await api.post("/missions/bootstrap/");
      setSelectedMissionId(null);
      await fetchCockpit(null);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractApiError(err, "Initialisation impossible.") };
    }
  }, [fetchCockpit]);

  const value = useMemo(
    () => ({
      missions,
      selectedMissionId,
      setSelectedMissionId,
      cockpit,
      mission: cockpit?.mission || null,
      loading,
      error,
      fromCache,
      lastSyncedAt,
      noMission,
      bootstrapDemo,
      refresh: () => fetchCockpit(),
    }),
    [
      missions,
      selectedMissionId,
      cockpit,
      loading,
      error,
      fromCache,
      lastSyncedAt,
      noMission,
      bootstrapDemo,
      fetchCockpit,
    ]
  );

  return <MissionContext.Provider value={value}>{children}</MissionContext.Provider>;
}

export function useMissionData() {
  const ctx = useContext(MissionContext);
  if (!ctx) throw new Error("useMissionData doit être utilisé dans MissionProvider");
  return ctx;
}

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, HeartPulse, Plus, Settings } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, DataSourceBadge } from "../components/ui/Badge";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { Modal } from "../components/ui/Modal";

export function HealthPage() {
  const { mission, cockpit, refresh } = useMissionData();
  const { isOffline, enqueueAction } = useOffline();
  const { notifySuccess, notifyError, notifyWarning } = useToast();

  const [metrics, setMetrics] = useState([]);
  const [threshold, setThreshold] = useState(null);
  const [loading, setLoading] = useState(true);
  const [anomaliesOnly, setAnomaliesOnly] = useState(false);
  const [thresholdModal, setThresholdModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    heart_rate_bpm: 88,
    body_temp_c: 37.0,
    spo2_pct: 98,
    activity_level: "MODERATE",
    hydration_pct: 74,
    fatigue_score: 25,
    source: "Saisie explorateur",
    is_simulated: false,
  });

  const [threshForm, setThreshForm] = useState({
    min_heart_rate: 50,
    max_heart_rate: 145,
    min_body_temp_c: 35.8,
    max_body_temp_c: 38.2,
    min_spo2_pct: 92,
    min_hydration_pct: 45,
  });

  const loadData = async () => {
    if (!mission?.id) {
      setLoading(false);
      return;
    }
    if (isOffline && cockpit) {
      setMetrics(cockpit.health_history || []);
      setThreshold(cockpit.health_threshold || null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [mRes, tRes] = await Promise.all([
        api.get(`/health/metrics/?mission=${mission.id}`),
        api.get(`/health/thresholds/?mission=${mission.id}`),
      ]);
      const list = mRes.data?.results || mRes.data || [];
      setMetrics(list);
      const t = Array.isArray(tRes.data) ? tRes.data[0] : null;
      setThreshold(t);
      if (t) {
        setThreshForm({
          min_heart_rate: t.min_heart_rate,
          max_heart_rate: t.max_heart_rate,
          min_body_temp_c: t.min_body_temp_c,
          max_body_temp_c: t.max_body_temp_c,
          min_spo2_pct: t.min_spo2_pct,
          min_hydration_pct: t.min_hydration_pct,
        });
      }
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de chargement du module Santé."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mission?.id, isOffline]);

  const handleRecordMetric = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    const payload = {
      mission: mission.id,
      heart_rate_bpm: Number(form.heart_rate_bpm),
      body_temp_c: Number(form.body_temp_c),
      spo2_pct: Number(form.spo2_pct),
      activity_level: form.activity_level,
      hydration_pct: Number(form.hydration_pct),
      fatigue_score: Number(form.fatigue_score),
      source: form.source.trim() || "Saisie explorateur",
      is_simulated: form.is_simulated,
    };

    if (isOffline) {
      enqueueAction({
        label: `Mesure santé (${payload.heart_rate_bpm} bpm)`,
        method: "post",
        url: "/health/metrics/",
        payload,
      });
      notifyWarning("Mesure enregistrée localement en file hors connexion.");
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post("/health/metrics/", payload);
      if (data.is_anomaly) {
        notifyWarning(data.anomaly_reason, "Anomalie physiologique détectée !");
      } else {
        notifySuccess("Mesure physiologique enregistrée.");
      }
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible d'enregistrer la mesure."));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveThresholds = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    setSaving(true);
    try {
      const payload = {
        mission: mission.id,
        min_heart_rate: Number(threshForm.min_heart_rate),
        max_heart_rate: Number(threshForm.max_heart_rate),
        min_body_temp_c: Number(threshForm.min_body_temp_c),
        max_body_temp_c: Number(threshForm.max_body_temp_c),
        min_spo2_pct: Number(threshForm.min_spo2_pct),
        min_hydration_pct: Number(threshForm.min_hydration_pct),
      };
      if (threshold?.id) {
        await api.patch(`/health/thresholds/${threshold.id}/`, payload);
      } else {
        await api.post("/health/thresholds/", payload);
      }
      notifySuccess("Seuils de détection mis à jour.");
      setThresholdModal(false);
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Seuils invalides."));
    } finally {
      setSaving(false);
    }
  };

  if (loading && metrics.length === 0) {
    return <LoadingSpinner label="Chargement des constantes vitales…" />;
  }

  const displayed = anomaliesOnly ? metrics.filter((m) => m.is_anomaly) : metrics;
  const chartData = [...metrics]
    .slice(0, 14)
    .reverse()
    .map((m) => ({
      time: new Date(m.recorded_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      hr: m.heart_rate_bpm,
      temp: m.body_temp_c,
      hydration: m.hydration_pct,
    }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <HeartPulse size={24} style={{ color: "var(--vert-300)" }} />
            Module Santé &amp; Biométrie
          </h1>
          <p className="page-subtitle">
            Historique physiologique, niveau d&apos;activité et détection automatique des anomalies.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sand"
          onClick={() => setThresholdModal(true)}
          disabled={isOffline}
        >
          <Settings size={16} />
          Configurer les seuils
        </button>
      </div>

      {threshold && (
        <div className="card" style={{ padding: "12px 18px" }}>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: "0.86rem" }}>
            <span>
              <strong>FC :</strong> {threshold.min_heart_rate}–{threshold.max_heart_rate} bpm
            </span>
            <span>
              <strong>Température :</strong> {threshold.min_body_temp_c}–{threshold.max_body_temp_c}°C
            </span>
            <span>
              <strong>SpO2 min :</strong> {threshold.min_spo2_pct}%
            </span>
            <span>
              <strong>Hydratation min :</strong> {threshold.min_hydration_pct}%
            </span>
          </div>
        </div>
      )}

      <div className="grid-2">
        <form className="card form-grid" onSubmit={handleRecordMetric}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h2 className="card-title">
              <Plus size={18} />
              Enregistrer une mesure
            </h2>
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="hr">Fréquence cardiaque (bpm)</label>
              <input
                id="hr"
                type="number"
                className="input"
                min={25}
                max={240}
                value={form.heart_rate_bpm}
                onChange={(e) => setForm((f) => ({ ...f, heart_rate_bpm: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="btemp">Température corporelle (°C)</label>
              <input
                id="btemp"
                type="number"
                step="0.1"
                min={30}
                max={44}
                className="input"
                value={form.body_temp_c}
                onChange={(e) => setForm((f) => ({ ...f, body_temp_c: e.target.value }))}
                required
              />
            </div>
          </div>

          <div className="grid-3" style={{ gap: 12 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="spo2">SpO2 (%)</label>
              <input
                id="spo2"
                type="number"
                min={50}
                max={100}
                className="input"
                value={form.spo2_pct}
                onChange={(e) => setForm((f) => ({ ...f, spo2_pct: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="hydr">Hydratation (%)</label>
              <input
                id="hydr"
                type="number"
                min={0}
                max={100}
                className="input"
                value={form.hydration_pct}
                onChange={(e) => setForm((f) => ({ ...f, hydration_pct: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="act">Activité</label>
              <select
                id="act"
                className="select"
                value={form.activity_level}
                onChange={(e) => setForm((f) => ({ ...f, activity_level: e.target.value }))}
              >
                <option value="REST">Repos</option>
                <option value="MODERATE">Modérée</option>
                <option value="INTENSE">Intense</option>
                <option value="CRITICAL">Surcharge critique</option>
              </select>
            </div>
          </div>

          <div className="grid-2" style={{ gap: 12, alignItems: "end" }}>
            <div className="form-field">
              <label className="form-label" htmlFor="hsrc">Source</label>
              <input
                id="hsrc"
                className="input"
                value={form.source}
                onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
              />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 10 }}>
              <input
                type="checkbox"
                checked={form.is_simulated}
                onChange={(e) => setForm((f) => ({ ...f, is_simulated: e.target.checked }))}
              />
              <span style={{ fontSize: "0.86rem" }}>Marquer comme donnée simulée</span>
            </label>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Enregistrement…" : "Enregistrer la mesure"}
          </button>
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Tendances biométriques</h2>
          </div>
          <div style={{ width: "100%", height: 265 }}>
            <ResponsiveContainer>
              <LineChart data={chartData}>
                <CartesianGrid stroke="rgba(194,85,121,0.12)" strokeDasharray="3 3" />
                <XAxis dataKey="time" stroke="#a98c9e" fontSize={12} />
                <YAxis stroke="#a98c9e" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(255,250,252,0.96)",
                    borderColor: "#f9c9d8",
                    borderRadius: 8,
                  }}
                />
                <Line type="monotone" dataKey="hr" name="FC (bpm)" stroke="#e46a8a" strokeWidth={2} />
                <Line type="monotone" dataKey="hydration" name="Hydratation (%)" stroke="#7db89b" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Historique des mesures ({displayed.length})</h2>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.86rem" }}>
            <input
              type="checkbox"
              checked={anomaliesOnly}
              onChange={(e) => setAnomaliesOnly(e.target.checked)}
            />
            Anomalies uniquement
          </label>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>FC</th>
                <th>Temp.</th>
                <th>SpO2</th>
                <th>Hydrat.</th>
                <th>Activité</th>
                <th>Statut</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {displayed.map((m) => (
                <tr key={m.id}>
                  <td className="mono">{new Date(m.recorded_at).toLocaleString("fr-FR")}</td>
                  <td className="mono">{m.heart_rate_bpm} bpm</td>
                  <td className="mono">{Number(m.body_temp_c).toFixed(1)}°C</td>
                  <td className="mono">{m.spo2_pct}%</td>
                  <td className="mono">{m.hydration_pct}%</td>
                  <td>{m.activity_display}</td>
                  <td>
                    {m.is_anomaly ? (
                      <Badge variant="critical">
                        <AlertTriangle size={12} />
                        {m.anomaly_reason || "Anomalie"}
                      </Badge>
                    ) : (
                      <Badge variant="ok">Normal</Badge>
                    )}
                  </td>
                  <td>
                    <DataSourceBadge isSimulated={m.is_simulated} label={m.is_simulated ? "SIMULÉE" : "RÉELLE"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={thresholdModal} onClose={() => setThresholdModal(false)} title="Seuils de détection santé" icon={Settings}>
        <form className="form-grid" onSubmit={handleSaveThresholds}>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-field">
              <label className="form-label">FC min (bpm)</label>
              <input
                type="number"
                className="input"
                value={threshForm.min_heart_rate}
                onChange={(e) => setThreshForm((f) => ({ ...f, min_heart_rate: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">FC max (bpm)</label>
              <input
                type="number"
                className="input"
                value={threshForm.max_heart_rate}
                onChange={(e) => setThreshForm((f) => ({ ...f, max_heart_rate: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Température min (°C)</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={threshForm.min_body_temp_c}
                onChange={(e) => setThreshForm((f) => ({ ...f, min_body_temp_c: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Température max (°C)</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={threshForm.max_body_temp_c}
                onChange={(e) => setThreshForm((f) => ({ ...f, max_body_temp_c: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">SpO2 min (%)</label>
              <input
                type="number"
                className="input"
                value={threshForm.min_spo2_pct}
                onChange={(e) => setThreshForm((f) => ({ ...f, min_spo2_pct: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Hydratation min (%)</label>
              <input
                type="number"
                className="input"
                value={threshForm.min_hydration_pct}
                onChange={(e) => setThreshForm((f) => ({ ...f, min_hydration_pct: e.target.value }))}
                required
              />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setThresholdModal(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Sauvegarder les seuils
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

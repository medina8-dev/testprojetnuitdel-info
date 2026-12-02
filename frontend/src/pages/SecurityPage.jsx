import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, ShieldAlert } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, severityToBadgeVariant } from "../components/ui/Badge";
import { ConfirmSosModal } from "../components/ui/ConfirmSosModal";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { Modal } from "../components/ui/Modal";

export function SecurityPage() {
  const { mission, cockpit, refresh } = useMissionData();
  const { isOffline } = useOffline();
  const { notifySuccess, notifyError } = useToast();

  const [alerts, setAlerts] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [sosOpen, setSosOpen] = useState(false);
  const [incidentOpen, setIncidentOpen] = useState(false);

  const [incForm, setIncForm] = useState({
    title: "",
    description: "",
    severity: "URGENT",
    location_label: "",
    action_taken: "",
  });

  const loadData = async () => {
    if (!mission?.id) {
      setLoading(false);
      return;
    }
    if (isOffline && cockpit) {
      setAlerts(cockpit.active_alerts || []);
      setIncidents(cockpit.recent_incidents || []);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [aRes, iRes] = await Promise.all([
        api.get(`/alerts/items/?mission=${mission.id}`),
        api.get(`/alerts/incidents/?mission=${mission.id}`),
      ]);
      setAlerts(aRes.data || []);
      setIncidents(iRes.data || []);
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de chargement du module Sécurité."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mission?.id, isOffline]);

  const handleAlertAction = async (id, action) => {
    try {
      await api.post(`/alerts/items/${id}/${action}/`);
      notifySuccess(action === "acknowledge" ? "Alerte prise en charge." : "Alerte résolue.");
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Action impossible."));
    }
  };

  const handleCreateIncident = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    try {
      const pos = cockpit?.latest_position;
      await api.post("/alerts/incidents/", {
        ...incForm,
        mission: mission.id,
        latitude: pos?.latitude ?? mission.base_latitude,
        longitude: pos?.longitude ?? mission.base_longitude,
      });
      notifySuccess("Incident consigné dans l'historique.");
      setIncidentOpen(false);
      setIncForm({ title: "", description: "", severity: "URGENT", location_label: "", action_taken: "" });
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible de créer l'incident."));
    }
  };

  const handleCloseIncident = async (inc) => {
    try {
      await api.patch(`/alerts/incidents/${inc.id}/`, { status: "CLOSED" });
      notifySuccess("Incident clôturé.");
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Action impossible."));
    }
  };

  if (loading && alerts.length === 0) {
    return <LoadingSpinner label="Chargement des protocoles de sécurité…" />;
  }

  const filteredAlerts =
    severityFilter === "ALL" ? alerts : alerts.filter((a) => a.severity === severityFilter);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <ShieldAlert size={24} style={{ color: "var(--rouge)" }} />
            Sécurité, Alertes &amp; Incidents
          </h1>
          <p className="page-subtitle">
            Alertes critiques/urgentes/informatives, bouton SOS géolocalisé et procédures de réponse.
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-ghost" onClick={() => setIncidentOpen(true)} disabled={isOffline}>
            <Plus size={16} />
            Déclarer un incident
          </button>
          <button type="button" className="btn btn-sos" onClick={() => setSosOpen(true)}>
            <AlertTriangle size={16} />
            Déclencher SOS
          </button>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          ["ALL", `Toutes (${alerts.length})`],
          ["CRITICAL", `Critiques (${alerts.filter((a) => a.severity === "CRITICAL").length})`],
          ["URGENT", `Urgentes (${alerts.filter((a) => a.severity === "URGENT").length})`],
          ["INFO", `Informatives (${alerts.filter((a) => a.severity === "INFO").length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn btn-sm ${severityFilter === key ? "btn-sand" : "btn-ghost"}`}
            onClick={() => setSeverityFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="grid-2">
        {filteredAlerts.map((al) => (
          <article key={al.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 6 }}>
                <Badge variant={severityToBadgeVariant(al.severity)}>{al.severity_display}</Badge>
                <Badge variant={severityToBadgeVariant(al.status)}>{al.status_display}</Badge>
                {al.is_sos && <Badge variant="critical">SOS</Badge>}
                {al.is_simulated && <Badge variant="simulated">SIMULÉE</Badge>}
              </div>
              <span className="mono" style={{ fontSize: "0.78rem", color: "var(--texte-attenue)" }}>
                {new Date(al.created_at).toLocaleString("fr-FR")}
              </span>
            </div>

            <h3 style={{ margin: 0, fontSize: "1.02rem", color: "var(--sable-100)" }}>{al.title}</h3>
            <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--texte-secondaire)" }}>{al.message}</p>

            {al.latitude != null && (
              <div className="mono" style={{ fontSize: "0.8rem", color: "var(--sable)" }}>
                Localisation : {al.latitude.toFixed(4)}, {al.longitude.toFixed(4)}
              </div>
            )}

            {al.response_procedure && (
              <div
                style={{
                  padding: 10,
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(228,242,235,0.9)",
                  border: "1px solid rgba(125,184,155,0.45)",
                  fontSize: "0.82rem",
                  whiteSpace: "pre-line",
                }}
              >
                <strong style={{ color: "var(--vert-300)" }}>Procédure de réponse :</strong>
                {"\n"}
                {al.response_procedure}
              </div>
            )}

            {al.status !== "RESOLVED" && !isOffline && (
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                {al.status === "ACTIVE" && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleAlertAction(al.id, "acknowledge")}
                  >
                    Prendre en charge
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleAlertAction(al.id, "resolve")}
                >
                  <CheckCircle2 size={14} />
                  Marquer résolue
                </button>
              </div>
            )}
          </article>
        ))}
      </section>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Historique des incidents ({incidents.length})</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Incident</th>
                <th>Localisation</th>
                <th>Action menée</th>
                <th>Statut</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((inc) => (
                <tr key={inc.id}>
                  <td className="mono">{new Date(inc.occurred_at).toLocaleString("fr-FR")}</td>
                  <td>
                    <strong>{inc.title}</strong>
                    <div style={{ fontSize: "0.78rem", color: "var(--texte-secondaire)" }}>
                      {inc.description}
                    </div>
                  </td>
                  <td className="mono">{inc.location_label || "—"}</td>
                  <td>{inc.action_taken || "—"}</td>
                  <td>
                    <Badge variant={severityToBadgeVariant(inc.status)}>{inc.status_display}</Badge>
                  </td>
                  <td>
                    {inc.status !== "CLOSED" && !isOffline ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleCloseIncident(inc)}
                      >
                        Clôturer
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={incidentOpen} onClose={() => setIncidentOpen(false)} title="Consigner un incident">
        <form className="form-grid" onSubmit={handleCreateIncident}>
          <div className="form-field">
            <label className="form-label">Titre</label>
            <input
              className="input"
              value={incForm.title}
              onChange={(e) => setIncForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label">Gravité</label>
              <select
                className="select"
                value={incForm.severity}
                onChange={(e) => setIncForm((f) => ({ ...f, severity: e.target.value }))}
              >
                <option value="INFO">Informative</option>
                <option value="URGENT">Urgente</option>
                <option value="CRITICAL">Critique</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Lieu / Repère</label>
              <input
                className="input"
                value={incForm.location_label}
                onChange={(e) => setIncForm((f) => ({ ...f, location_label: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-field">
            <label className="form-label">Description</label>
            <textarea
              className="textarea"
              rows={3}
              value={incForm.description}
              onChange={(e) => setIncForm((f) => ({ ...f, description: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Action immédiate prise</label>
            <input
              className="input"
              value={incForm.action_taken}
              onChange={(e) => setIncForm((f) => ({ ...f, action_taken: e.target.value }))}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setIncidentOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary">
              Enregistrer l&apos;incident
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmSosModal
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        mission={mission}
        latestPosition={cockpit?.latest_position}
        onTriggered={() => {
          loadData();
          refresh();
        }}
      />
    </div>
  );
}

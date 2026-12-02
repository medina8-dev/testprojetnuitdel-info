import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Droplets, Minus, Plus, Zap } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, DataSourceBadge, severityToBadgeVariant } from "../components/ui/Badge";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { Modal } from "../components/ui/Modal";

export function ResourcesPage() {
  const { mission, cockpit, refresh } = useMissionData();
  const { isOffline, enqueueAction } = useOffline();
  const { notifySuccess, notifyError, notifyWarning } = useToast();

  const [resources, setResources] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adjustModal, setAdjustModal] = useState(null);
  const [deltaValue, setDeltaValue] = useState("-1");
  const [reason, setReason] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newRes, setNewRes] = useState({
    category: "WATER",
    name: "",
    unit: "L",
    current_amount: 5,
    max_capacity: 10,
    warning_threshold: 3,
    critical_threshold: 1.5,
    hourly_burn_rate: 0.3,
    is_simulated: false,
  });

  const forecasts = cockpit?.resource_forecasts || [];

  const loadData = async () => {
    if (!mission?.id) {
      setLoading(false);
      return;
    }
    if (isOffline && cockpit) {
      setResources(cockpit.resources || []);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rRes, lRes] = await Promise.all([
        api.get(`/resources/items/?mission=${mission.id}`),
        api.get(`/resources/logs/?mission=${mission.id}`),
      ]);
      setResources(rRes.data || []);
      setLogs(lRes.data?.results || lRes.data || []);
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de chargement des ressources."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mission?.id, isOffline]);

  const handleAdjust = async (e) => {
    e.preventDefault();
    if (!adjustModal) return;
    const payload = { delta: Number(deltaValue), reason: reason.trim() };

    if (isOffline) {
      enqueueAction({
        label: `Mouvement ressource ${adjustModal.name} (${deltaValue})`,
        method: "post",
        url: `/resources/items/${adjustModal.id}/adjust/`,
        payload,
      });
      notifyWarning("Ajustement mis en file hors connexion.");
      setAdjustModal(null);
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.post(`/resources/items/${adjustModal.id}/adjust/`, payload);
      if (data.status === "CRITICAL") {
        notifyWarning(`Seuil critique atteint sur ${data.name} !`, "Alerte ressource");
      } else {
        notifySuccess(`Stock mis à jour : ${data.current_amount} ${data.unit}.`);
      }
      setAdjustModal(null);
      setReason("");
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible d'ajuster la ressource."));
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    setSaving(true);
    try {
      await api.post("/resources/items/", {
        ...newRes,
        mission: mission.id,
        current_amount: Number(newRes.current_amount),
        max_capacity: Number(newRes.max_capacity),
        warning_threshold: Number(newRes.warning_threshold),
        critical_threshold: Number(newRes.critical_threshold),
        hourly_burn_rate: Number(newRes.hourly_burn_rate),
      });
      notifySuccess("Ressource ajoutée à la mission.");
      setCreateOpen(false);
      setNewRes((r) => ({ ...r, name: "" }));
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Validation impossible."));
    } finally {
      setSaving(false);
    }
  };

  if (loading && resources.length === 0) {
    return <LoadingSpinner label="Chargement de l'inventaire ressources…" />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Droplets size={24} style={{ color: "var(--sable)" }} />
            Gestion Intelligente des Ressources
          </h1>
          <p className="page-subtitle">
            Eau, nourriture, énergie et calcul prédictif d&apos;autonomie selon météo &amp; effort.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setCreateOpen(true)}
          disabled={isOffline}
        >
          <Plus size={16} />
          Ajouter une ressource
        </button>
      </div>

      <section className="grid-2">
        {resources.map((res) => {
          const fc = forecasts.find((f) => f.resource_id === res.id);
          return (
            <article key={res.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--texte-attenue)", textTransform: "uppercase" }}>
                    {res.category_display}
                  </div>
                  <h2 style={{ margin: "2px 0 0", fontSize: "1.1rem", color: "var(--sable-100)" }}>
                    {res.name}
                  </h2>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <Badge variant={severityToBadgeVariant(res.status)}>{res.status}</Badge>
                  <DataSourceBadge isSimulated={res.is_simulated} />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span className="mono" style={{ fontSize: "1.5rem", fontWeight: 700 }}>
                  {res.current_amount} <span style={{ fontSize: "0.9rem", color: "var(--sable-300)" }}>/ {res.max_capacity} {res.unit}</span>
                </span>
                <span className="mono" style={{ color: "var(--sable)" }}>{res.percentage}%</span>
              </div>

              <div className="progress-track">
                <div
                  className={`progress-fill ${res.status === "CRITICAL" ? "critical" : res.status === "WARNING" ? "warning" : ""}`}
                  style={{ width: `${res.percentage}%` }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", color: "var(--texte-secondaire)", flexWrap: "wrap", gap: 6 }}>
                <span>Seuil critique : {res.critical_threshold} {res.unit}</span>
                <span>
                  {fc?.adjusted_hours_remaining != null ? (
                    <>
                      <Zap size={12} style={{ verticalAlign: "middle", color: "var(--sable)" }} /> Autonomie ajustée :{" "}
                      <strong>{fc.adjusted_hours_remaining}h</strong>
                      {fc.factors.length > 0 && ` (${fc.factors.join(", ")})`}
                    </>
                  ) : res.estimated_hours_remaining != null ? (
                    `Autonomie ~${res.estimated_hours_remaining}h`
                  ) : (
                    "Usage ponctuel"
                  )}
                </span>
              </div>

              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setAdjustModal(res);
                    setDeltaValue("-0.5");
                    setReason("Consommation terrain");
                  }}
                >
                  <Minus size={14} />
                  Consommer
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setAdjustModal(res);
                    setDeltaValue("2");
                    setReason("Réapprovisionnement");
                  }}
                >
                  <Plus size={14} />
                  Recharger
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Niveau actuel des stocks (%)</h2>
          </div>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={resources.map((r) => ({ name: r.name.split(" ")[0], pct: r.percentage }))}>
                <CartesianGrid stroke="rgba(194,85,121,0.12)" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#a98c9e" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="#a98c9e" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(255,250,252,0.96)",
                    borderColor: "#f9c9d8",
                    borderRadius: 8,
                  }}
                />
                <Bar dataKey="pct" name="Niveau (%)" fill="#7db89b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Journal des mouvements</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ressource</th>
                  <th>Variation</th>
                  <th>Résultat</th>
                  <th>Motif</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 8).map((l) => (
                  <tr key={l.id}>
                    <td>{l.resource_name}</td>
                    <td className="mono" style={{ color: l.delta_amount >= 0 ? "var(--vert-300)" : "#c23d63" }}>
                      {l.delta_amount > 0 ? `+${l.delta_amount}` : l.delta_amount}
                    </td>
                    <td className="mono">{l.resulting_amount}</td>
                    <td>{l.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal open={Boolean(adjustModal)} onClose={() => setAdjustModal(null)} title={`Ajuster : ${adjustModal?.name || ""}`}>
        <form className="form-grid" onSubmit={handleAdjust}>
          <div className="form-field">
            <label className="form-label">Variation ({adjustModal?.unit}) — négatif = consommation</label>
            <input
              type="number"
              step="0.1"
              className="input"
              value={deltaValue}
              onChange={(e) => setDeltaValue(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Motif</label>
            <input
              className="input"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ravitaillement ou consommation"
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setAdjustModal(null)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Valider le mouvement
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nouvelle ressource">
        <form className="form-grid" onSubmit={handleCreate}>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-field">
              <label className="form-label">Catégorie</label>
              <select
                className="select"
                value={newRes.category}
                onChange={(e) => setNewRes((r) => ({ ...r, category: e.target.value }))}
              >
                <option value="WATER">Eau</option>
                <option value="FOOD">Nourriture</option>
                <option value="ENERGY">Énergie / Batteries</option>
                <option value="MEDICAL">Médical</option>
                <option value="OXYGEN">Oxygène</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Nom</label>
              <input
                className="input"
                value={newRes.name}
                onChange={(e) => setNewRes((r) => ({ ...r, name: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Unité</label>
              <input
                className="input"
                value={newRes.unit}
                onChange={(e) => setNewRes((r) => ({ ...r, unit: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Quantité actuelle</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={newRes.current_amount}
                onChange={(e) => setNewRes((r) => ({ ...r, current_amount: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Capacité max</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={newRes.max_capacity}
                onChange={(e) => setNewRes((r) => ({ ...r, max_capacity: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Seuil critique</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={newRes.critical_threshold}
                onChange={(e) => setNewRes((r) => ({ ...r, critical_threshold: e.target.value }))}
                required
              />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Créer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import { useEffect, useState } from "react";
import { CheckCircle2, PackageCheck, Plus, ShieldCheck } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, severityToBadgeVariant } from "../components/ui/Badge";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";

export function SortiesPage() {
  const { mission, cockpit, refresh } = useMissionData();
  const { isOffline } = useOffline();
  const { notifySuccess, notifyError } = useToast();

  const [equipment, setEquipment] = useState([]);
  const [sorties, setSorties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [sortieForm, setSortieForm] = useState({
    title: "Sortie terrain secteur Est",
    destination: "Point de relevé WP-2",
    auto_evaluate: true,
    equipment_ok: true,
    battery_ok: true,
    reserves_ok: true,
    weather_ok: true,
    notes: "",
  });

  const [eqForm, setEqForm] = useState({
    name: "",
    category: "SURVIVAL",
    serial_number: "",
    battery_pct: 100,
    status: "OPERATIONAL",
  });

  const loadData = async () => {
    if (!mission?.id) {
      setLoading(false);
      return;
    }
    if (isOffline && cockpit) {
      setEquipment(cockpit.equipment_items || []);
      setSorties(cockpit.latest_sortie ? [cockpit.latest_sortie] : []);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [eRes, sRes] = await Promise.all([
        api.get(`/equipment/items/?mission=${mission.id}`),
        api.get(`/equipment/sorties/?mission=${mission.id}`),
      ]);
      setEquipment(eRes.data || []);
      setSorties(sRes.data || []);
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de chargement du module Sorties."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mission?.id, isOffline]);

  const handleCreateSortie = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    setSaving(true);
    try {
      await api.post("/equipment/sorties/", { ...sortieForm, mission: mission.id });
      notifySuccess("Évaluation de préparation enregistrée.");
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible d'évaluer la sortie."));
    } finally {
      setSaving(false);
    }
  };

  const handleValidateDeparture = async (sortieId) => {
    try {
      await api.post(`/equipment/sorties/${sortieId}/validate_departure/`);
      notifySuccess("Départ validé !");
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Départ bloqué (NO-GO)."));
    }
  };

  const handleCycleEqStatus = async (item) => {
    const order = ["OPERATIONAL", "DEGRADED", "FAULTY"];
    const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
    try {
      await api.patch(`/equipment/items/${item.id}/`, { status: nextStatus });
      notifySuccess(`${item.name} -> ${nextStatus}`);
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Mise à jour impossible."));
    }
  };

  const handleAddEquipment = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    try {
      await api.post("/equipment/items/", {
        ...eqForm,
        mission: mission.id,
        battery_pct: eqForm.battery_pct === "" ? null : Number(eqForm.battery_pct),
      });
      notifySuccess("Équipement ajouté.");
      setEqForm({ name: "", category: "SURVIVAL", serial_number: "", battery_pct: 100, status: "OPERATIONAL" });
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Ajout impossible."));
    }
  };

  if (loading && equipment.length === 0) {
    return <LoadingSpinner label="Chargement du contrôle matériel…" />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <PackageCheck size={24} style={{ color: "var(--sable)" }} />
            Préparation des Sorties (Go / No-Go)
          </h1>
          <p className="page-subtitle">
            Vérification du matériel, des batteries, des réserves et validation opérationnelle avant départ.
          </p>
        </div>
      </div>

      <div className="grid-2">
        <form className="card form-grid" onSubmit={handleCreateSortie}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h2 className="card-title">
              <ShieldCheck size={18} />
              Évaluer une sortie
            </h2>
          </div>

          <div className="form-field">
            <label className="form-label">Intitulé de sortie</label>
            <input
              className="input"
              value={sortieForm.title}
              onChange={(e) => setSortieForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Destination</label>
            <input
              className="input"
              value={sortieForm.destination}
              onChange={(e) => setSortieForm((f) => ({ ...f, destination: e.target.value }))}
              required
            />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.88rem" }}>
            <input
              type="checkbox"
              checked={sortieForm.auto_evaluate}
              onChange={(e) => setSortieForm((f) => ({ ...f, auto_evaluate: e.target.checked }))}
            />
            Évaluer automatiquement depuis l&apos;état réel matériel / batteries / réserves / météo
          </label>

          {!sortieForm.auto_evaluate && (
            <div className="grid-2" style={{ gap: 8 }}>
              {[
                ["equipment_ok", "Matériel OK"],
                ["battery_ok", "Batteries OK"],
                ["reserves_ok", "Réserves OK"],
                ["weather_ok", "Météo OK"],
              ].map(([key, label]) => (
                <label key={key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem" }}>
                  <input
                    type="checkbox"
                    checked={sortieForm[key]}
                    onChange={(e) => setSortieForm((f) => ({ ...f, [key]: e.target.checked }))}
                  />
                  {label}
                </label>
              ))}
            </div>
          )}

          <div className="form-field">
            <label className="form-label">Notes</label>
            <textarea
              className="textarea"
              rows={2}
              value={sortieForm.notes}
              onChange={(e) => setSortieForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving || isOffline}>
            Calculer l&apos;état opérationnel
          </button>
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Validations de départ</h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {sorties.map((s) => (
              <div
                key={s.id}
                style={{
                  padding: 12,
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(255,255,255,0.6)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                  <strong>{s.title}</strong>
                  <Badge variant={severityToBadgeVariant(s.readiness_status)}>
                    {s.readiness_display} ({s.operational_score}%)
                  </Badge>
                </div>
                <div style={{ fontSize: "0.82rem", color: "var(--texte-secondaire)", marginBottom: 8 }}>
                  Destination : {s.destination} • Matériel {s.equipment_ok ? "OK" : "KO"} • Batteries{" "}
                  {s.battery_ok ? "OK" : "KO"} • Réserves {s.reserves_ok ? "OK" : "KO"} • Météo{" "}
                  {s.weather_ok ? "OK" : "KO"}
                </div>
                {s.validated_for_departure ? (
                  <Badge variant="ok">
                    <CheckCircle2 size={12} />
                    Départ validé
                  </Badge>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sand btn-sm"
                    onClick={() => handleValidateDeparture(s.id)}
                    disabled={isOffline}
                  >
                    Valider le départ
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Inventaire matériel ({equipment.length})</h2>
        </div>

        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Équipement</th>
                <th>Catégorie</th>
                <th>N° série</th>
                <th>Batterie</th>
                <th>État</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {equipment.map((eq) => (
                <tr key={eq.id}>
                  <td><strong>{eq.name}</strong></td>
                  <td>{eq.category_display}</td>
                  <td className="mono">{eq.serial_number || "—"}</td>
                  <td className="mono">{eq.battery_pct != null ? `${eq.battery_pct}%` : "Passif"}</td>
                  <td>
                    <Badge variant={severityToBadgeVariant(eq.status)}>{eq.status_display}</Badge>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleCycleEqStatus(eq)}
                      disabled={isOffline}
                    >
                      Changer état
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={handleAddEquipment} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
          <div className="form-field" style={{ flex: "1 1 200px" }}>
            <label className="form-label">Nouvel équipement</label>
            <input
              className="input"
              placeholder="Ex: Lampe frontale secours"
              value={eqForm.name}
              onChange={(e) => setEqForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-field" style={{ width: 160 }}>
            <label className="form-label">Catégorie</label>
            <select
              className="select"
              value={eqForm.category}
              onChange={(e) => setEqForm((f) => ({ ...f, category: e.target.value }))}
            >
              <option value="SURVIVAL">Survie</option>
              <option value="COMM">Communication</option>
              <option value="NAV">Navigation</option>
              <option value="POWER">Énergie</option>
              <option value="SENSOR">Capteurs</option>
              <option value="MEDICAL">Médical</option>
            </select>
          </div>
          <div className="form-field" style={{ width: 110 }}>
            <label className="form-label">Batterie %</label>
            <input
              type="number"
              min={0}
              max={100}
              className="input"
              value={eqForm.battery_pct}
              onChange={(e) => setEqForm((f) => ({ ...f, battery_pct: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={isOffline}>
            <Plus size={15} />
            Ajouter
          </button>
        </form>
      </div>
    </div>
  );
}

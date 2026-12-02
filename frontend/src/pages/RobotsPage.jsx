import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BatteryCharging, Bot, Plus, Radio, Rocket, Send, Thermometer, Trash2 } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, DataSourceBadge, severityToBadgeVariant } from "../components/ui/Badge";
import { EmptyState, LoadingSpinner } from "../components/ui/LoadingSpinner";
import { Modal } from "../components/ui/Modal";

export function RobotsPage() {
  const { mission, cockpit, refresh } = useMissionData();
  const { isControlCenter } = useAuth();
  const { isOffline } = useOffline();
  const { notifySuccess, notifyError, notifyWarning } = useToast();

  const [robots, setRobots] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRobot, setSelectedRobot] = useState(null);
  const [saving, setSaving] = useState(false);
  const [catalogue, setCatalogue] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [robotToDelete, setRobotToDelete] = useState(null);
  const emptyRobotForm = () => ({
    model: "CUSTOM",
    code: "",
    name: "",
    role_description: "",
    status: "ONLINE",
    battery_pct: 100,
    signal_strength_pct: 90,
    temperature_c: 38,
    latitude: mission?.base_latitude ?? 31.1492,
    longitude: mission?.base_longitude ?? -3.9985,
    is_simulated: true,
  });
  const [robotForm, setRobotForm] = useState(emptyRobotForm);

  const [teleForm, setTeleForm] = useState({
    battery_pct: 80,
    signal_strength_pct: 90,
    status: "ONLINE",
    temperature_c: 40,
    sensor_alerts_text: "",
    is_simulated: true,
  });

  const loadData = async () => {
    if (!mission?.id) {
      setLoading(false);
      return;
    }
    if (isOffline && cockpit) {
      setRobots(cockpit.robots || []);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [uRes, tRes] = await Promise.all([
        api.get(`/robots/units/?mission=${mission.id}`),
        api.get(`/robots/telemetry/?mission=${mission.id}`),
      ]);
      setRobots(uRes.data || []);
      setLogs(tRes.data?.results || tRes.data || []);
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de chargement de la flotte robots."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mission?.id, isOffline]);

  useEffect(() => {
    api
      .get("/robots/units/catalogue/")
      .then(({ data }) => setCatalogue(Array.isArray(data) ? data : []))
      .catch(() => setCatalogue([]));
  }, []);

  const openCreateModal = () => {
    setRobotForm(emptyRobotForm());
    setCreateOpen(true);
  };

  // Sélection d'un modèle du catalogue : pré-remplit le formulaire
  const handlePickModel = (model) => {
    const spec = catalogue.find((c) => c.code === model);
    const taken = new Set(robots.map((r) => r.code));
    let code = spec?.code || "";
    for (let n = 2; code && taken.has(code); n += 1) code = `${spec.code}-${n}`;
    setRobotForm((f) => ({
      ...f,
      model,
      ...(spec
        ? {
            code,
            name: taken.has(spec.code) ? `${spec.name} (${code})` : spec.name,
            role_description: spec.role_description,
            battery_pct: spec.battery_pct,
            signal_strength_pct: spec.signal_strength_pct,
            temperature_c: spec.temperature_c,
          }
        : { code: "", name: "", role_description: "" }),
    }));
  };

  const handleCreateRobot = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    setSaving(true);
    try {
      const { data } = await api.post("/robots/units/", {
        mission: mission.id,
        code: robotForm.code.trim(),
        name: robotForm.name.trim(),
        role_description: robotForm.role_description.trim(),
        status: robotForm.status,
        battery_pct: Number(robotForm.battery_pct),
        signal_strength_pct: Number(robotForm.signal_strength_pct),
        temperature_c: Number(robotForm.temperature_c),
        latitude: Number(robotForm.latitude),
        longitude: Number(robotForm.longitude),
        sensor_alerts: [],
        is_simulated: robotForm.is_simulated,
      });
      notifySuccess(`Robot ${data.code} déployé sur la mission.`);
      setCreateOpen(false);
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible d'ajouter le robot."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeployFleet = async () => {
    if (!mission?.id) return;
    setSaving(true);
    try {
      const { data } = await api.post("/robots/units/deploy-fleet/", { mission: mission.id });
      notifySuccess(
        data.length ? `Flotte déployée : ${data.map((r) => r.code).join(", ")}.` : "Flotte déjà complète."
      );
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Déploiement impossible."));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRobot = async () => {
    if (!robotToDelete) return;
    setSaving(true);
    try {
      await api.delete(`/robots/units/${robotToDelete.id}/`);
      notifySuccess(`Robot ${robotToDelete.code} retiré de la mission.`);
      setRobotToDelete(null);
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Retrait impossible."));
    } finally {
      setSaving(false);
    }
  };

  const setField = (key) => (e) =>
    setRobotForm((f) => ({
      ...f,
      [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));

  const openTelemetryModal = (robot) => {
    setSelectedRobot(robot);
    setTeleForm({
      battery_pct: robot.battery_pct,
      signal_strength_pct: robot.signal_strength_pct,
      status: robot.status,
      temperature_c: robot.temperature_c,
      sensor_alerts_text: (robot.sensor_alerts || []).join(", "),
      is_simulated: robot.is_simulated,
    });
  };

  const handleSendTelemetry = async (e) => {
    e.preventDefault();
    if (!selectedRobot) return;
    setSaving(true);
    try {
      const sensorAlerts = teleForm.sensor_alerts_text
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const { data } = await api.post(`/robots/units/${selectedRobot.id}/telemetry/`, {
        battery_pct: Number(teleForm.battery_pct),
        signal_strength_pct: Number(teleForm.signal_strength_pct),
        status: teleForm.status,
        temperature_c: Number(teleForm.temperature_c),
        sensor_alerts: sensorAlerts,
        is_simulated: teleForm.is_simulated,
      });
      if (data.status === "WARNING" || data.status === "OFFLINE") {
        notifyWarning(`Télémétrie ${data.code} mise à jour avec alerte.`);
      } else {
        notifySuccess(`Télémétrie ${data.code} synchronisée.`);
      }
      setSelectedRobot(null);
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible d'envoyer la télémétrie."));
    } finally {
      setSaving(false);
    }
  };

  if (loading && robots.length === 0) {
    return <LoadingSpinner label="Connexion à la flotte robots…" />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Bot size={24} style={{ color: "var(--sable)" }} />
            Flotte Robots ({robots.length})
          </h1>
          <p className="page-subtitle">
            Supervision batterie, dernière communication, géolocalisation et alertes capteurs.
          </p>
        </div>
        {isControlCenter && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleDeployFleet}
              disabled={saving || isOffline}
              title="Ajoute QrX16 et CH2019 s'ils ne sont pas déjà sur la mission"
            >
              <Rocket size={15} />
              Déployer QrX16 &amp; CH2019
            </button>
            <button type="button" className="btn btn-primary" onClick={openCreateModal} disabled={isOffline}>
              <Plus size={15} />
              Ajouter un robot
            </button>
          </div>
        )}
      </div>

      {robots.length === 0 && (
        <div className="card">
          <EmptyState
            icon={Bot}
            title="Aucun robot sur cette mission"
            description={
              isControlCenter
                ? "Déployez la flotte standard QrX16 & CH2019 ou ajoutez un robot personnalisé."
                : "Le centre de contrôle doit déployer des robots sur la mission."
            }
            action={
              isControlCenter && (
                <button type="button" className="btn btn-sand" onClick={handleDeployFleet} disabled={saving || isOffline}>
                  <Rocket size={15} />
                  Déployer QrX16 &amp; CH2019
                </button>
              )
            }
          />
        </div>
      )}

      <section className="grid-2">
        {robots.map((robot) => (
          <article key={robot.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--sable)", fontWeight: 700 }}>{robot.code}</div>
                <h2 style={{ margin: "2px 0", fontSize: "1.15rem", color: "var(--blanc)" }}>{robot.name}</h2>
                <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--texte-secondaire)" }}>
                  {robot.role_description}
                </p>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Badge variant={severityToBadgeVariant(robot.status)}>{robot.status_display}</Badge>
                <DataSourceBadge isSimulated={robot.is_simulated} />
              </div>
            </div>

            <div className="grid-3" style={{ gap: 10 }}>
              <div style={{ padding: 10, borderRadius: "var(--radius-sm)", background: "rgba(255,255,255,0.6)" }}>
                <div style={{ fontSize: "0.74rem", color: "var(--texte-attenue)" }}>Batterie</div>
                <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 700 }}>
                  <BatteryCharging size={14} style={{ verticalAlign: "middle", color: "var(--vert-300)" }} />{" "}
                  {robot.battery_pct}%
                </div>
              </div>
              <div style={{ padding: 10, borderRadius: "var(--radius-sm)", background: "rgba(255,255,255,0.6)" }}>
                <div style={{ fontSize: "0.74rem", color: "var(--texte-attenue)" }}>Signal radio</div>
                <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 700 }}>
                  <Radio size={14} style={{ verticalAlign: "middle", color: "var(--sable)" }} />{" "}
                  {robot.signal_strength_pct}%
                </div>
              </div>
              <div style={{ padding: 10, borderRadius: "var(--radius-sm)", background: "rgba(255,255,255,0.6)" }}>
                <div style={{ fontSize: "0.74rem", color: "var(--texte-attenue)" }}>Température</div>
                <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 700 }}>
                  <Thermometer size={14} style={{ verticalAlign: "middle", color: "var(--orange)" }} />{" "}
                  {robot.temperature_c}°C
                </div>
              </div>
            </div>

            <div style={{ fontSize: "0.82rem", color: "var(--texte-secondaire)" }}>
              <div>
                Position GPS :{" "}
                <span className="mono">
                  {robot.latitude.toFixed(4)}, {robot.longitude.toFixed(4)}
                </span>
              </div>
              <div>
                Dernière communication :{" "}
                <span className="mono">
                  {new Date(robot.last_communication_at).toLocaleString("fr-FR")}
                </span>
              </div>
            </div>

            {robot.sensor_alerts?.length > 0 ? (
              <div className="form-error" style={{ padding: "8px 12px" }}>
                Alertes capteurs : {robot.sensor_alerts.join(" • ")}
              </div>
            ) : (
              <div className="form-success" style={{ padding: "8px 12px" }}>
                Tous les capteurs embarqués sont nominaux.
              </div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-sand btn-sm"
              onClick={() => openTelemetryModal(robot)}
              disabled={isOffline}
              style={{ alignSelf: "flex-start" }}
            >
              <Send size={14} />
              Mettre à jour la télémétrie
            </button>
            {isControlCenter && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setRobotToDelete(robot)}
                disabled={isOffline}
                style={{ alignSelf: "flex-start" }}
              >
                <Trash2 size={14} />
                Retirer
              </button>
            )}
            </div>
          </article>
        ))}
      </section>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Comparatif batterie &amp; signal</h2>
          </div>
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer>
              <BarChart
                data={robots.map((r) => ({
                  code: r.code,
                  batterie: r.battery_pct,
                  signal: r.signal_strength_pct,
                }))}
              >
                <CartesianGrid stroke="rgba(194,85,121,0.12)" strokeDasharray="3 3" />
                <XAxis dataKey="code" stroke="#a98c9e" />
                <YAxis domain={[0, 100]} stroke="#a98c9e" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(255,250,252,0.96)",
                    borderColor: "#f9c9d8",
                    borderRadius: 8,
                  }}
                />
                <Bar dataKey="batterie" name="Batterie (%)" fill="#7db89b" radius={[6, 6, 0, 0]} />
                <Bar dataKey="signal" name="Signal (%)" fill="#e2b04a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Journal de télémétrie récent</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Robot</th>
                  <th>Batterie</th>
                  <th>Signal</th>
                  <th>Statut</th>
                  <th>Horodatage</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 8).map((l) => (
                  <tr key={l.id}>
                    <td><strong>{l.robot_code}</strong></td>
                    <td className="mono">{l.battery_pct}%</td>
                    <td className="mono">{l.signal_strength_pct}%</td>
                    <td>{l.status}</td>
                    <td className="mono">{new Date(l.recorded_at).toLocaleTimeString("fr-FR")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(selectedRobot)}
        onClose={() => setSelectedRobot(null)}
        title={`Télémétrie : ${selectedRobot?.code || ""}`}
      >
        <form className="form-grid" onSubmit={handleSendTelemetry}>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label">Batterie (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                className="input"
                value={teleForm.battery_pct}
                onChange={(e) => setTeleForm((f) => ({ ...f, battery_pct: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Signal (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                className="input"
                value={teleForm.signal_strength_pct}
                onChange={(e) => setTeleForm((f) => ({ ...f, signal_strength_pct: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Statut</label>
              <select
                className="select"
                value={teleForm.status}
                onChange={(e) => setTeleForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="ONLINE">En ligne</option>
                <option value="STANDBY">En veille</option>
                <option value="WARNING">Alerte capteur</option>
                <option value="OFFLINE">Hors ligne</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Température (°C)</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={teleForm.temperature_c}
                onChange={(e) => setTeleForm((f) => ({ ...f, temperature_c: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-field">
            <label className="form-label">Alertes capteurs (séparées par des virgules)</label>
            <input
              className="input"
              value={teleForm.sensor_alerts_text}
              onChange={(e) => setTeleForm((f) => ({ ...f, sensor_alerts_text: e.target.value }))}
              placeholder="Ex: Surchauffe lidar, Poussière optique"
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setSelectedRobot(null)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Transmettre la trame
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Ajouter un robot" icon={Bot}>
        <form className="form-grid" onSubmit={handleCreateRobot}>
          <div className="form-field">
            <label className="form-label" htmlFor="rb-model">Modèle</label>
            <select id="rb-model" className="select" value={robotForm.model} onChange={(e) => handlePickModel(e.target.value)}>
              <option value="CUSTOM">Robot personnalisé</option>
              {catalogue.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="rb-code">Code (unique sur la mission)</label>
              <input id="rb-code" className="input" placeholder="QrX17" value={robotForm.code} onChange={setField("code")} required maxLength={30} />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="rb-status">Statut</label>
              <select id="rb-status" className="select" value={robotForm.status} onChange={setField("status")}>
                <option value="ONLINE">En ligne</option>
                <option value="STANDBY">En veille</option>
                <option value="WARNING">Alerte capteur</option>
                <option value="OFFLINE">Hors ligne</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </div>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="rb-name">Nom</label>
            <input id="rb-name" className="input" value={robotForm.name} onChange={setField("name")} required maxLength={100} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="rb-role">Rôle / mission</label>
            <input id="rb-role" className="input" value={robotForm.role_description} onChange={setField("role_description")} required maxLength={160} />
          </div>
          <div className="grid-3" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="rb-bat">Batterie (%)</label>
              <input id="rb-bat" type="number" min={0} max={100} className="input" value={robotForm.battery_pct} onChange={setField("battery_pct")} required />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="rb-sig">Signal (%)</label>
              <input id="rb-sig" type="number" min={0} max={100} className="input" value={robotForm.signal_strength_pct} onChange={setField("signal_strength_pct")} required />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="rb-temp">Température (°C)</label>
              <input id="rb-temp" type="number" step="0.1" className="input" value={robotForm.temperature_c} onChange={setField("temperature_c")} required />
            </div>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="rb-lat">Latitude</label>
              <input id="rb-lat" type="number" step="any" className="input" value={robotForm.latitude} onChange={setField("latitude")} required />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="rb-lon">Longitude</label>
              <input id="rb-lon" type="number" step="any" className="input" value={robotForm.longitude} onChange={setField("longitude")} required />
            </div>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: "0.88rem" }}>
            <input type="checkbox" checked={robotForm.is_simulated} onChange={setField("is_simulated")} />
            Données simulées
          </label>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Déployer le robot
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(robotToDelete)} onClose={() => setRobotToDelete(null)} title="Retirer le robot" icon={Trash2}>
        <p style={{ marginTop: 0, color: "var(--texte-secondaire)" }}>
          Retirer <strong>{robotToDelete?.code}</strong> ({robotToDelete?.name}) de la mission ? Son
          historique de télémétrie sera supprimé.
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="btn btn-ghost" onClick={() => setRobotToDelete(null)}>
            Annuler
          </button>
          <button type="button" className="btn btn-danger" onClick={handleDeleteRobot} disabled={saving}>
            Retirer
          </button>
        </div>
      </Modal>
    </div>
  );
}

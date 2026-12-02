import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BatteryCharging,
  Bot,
  CheckSquare,
  Compass,
  Droplets,
  Flame,
  HeartPulse,
  MapPin,
  PackageCheck,
  ShieldAlert,
  Sparkles,
  Thermometer,
  Utensils,
  Wind,
} from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, DataSourceBadge, severityToBadgeVariant } from "../components/ui/Badge";
import { EmptyState, LoadingSpinner } from "../components/ui/LoadingSpinner";
import { StatCard } from "../components/ui/StatCard";

function formatShortTime(iso) {
  if (!iso) return "--:--";
  try {
    return new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "--:--";
  }
}

export function CockpitPage() {
  const { cockpit, loading, error, refresh, fromCache, lastSyncedAt } = useMissionData();
  const { isOffline } = useOffline();
  const { notifySuccess, notifyError } = useToast();

  if (loading && !cockpit) {
    return <LoadingSpinner label="Initialisation du cockpit numérique…" />;
  }

  if (error && !cockpit) {
    return (
      <div className="card">
        <div className="form-error" style={{ marginBottom: 12 }}>
          {error}
        </div>
        <button type="button" className="btn btn-sand" onClick={() => refresh()}>
          Réessayer
        </button>
      </div>
    );
  }

  if (!cockpit) {
    return (
      <EmptyState
        icon={Compass}
        title="Aucune mission active"
        description="Vérifiez que la base de données est initialisée."
      />
    );
  }

  const {
    mission,
    environment_history = [],
    latest_position,
    latest_health,
    health_history = [],
    resources = [],
    resource_forecasts = [],
    robots = [],
    active_alerts = [],
    tasks_summary = {},
    latest_sortie,
  } = cockpit;

  const water = resources.find((r) => r.category === "WATER");
  const food = resources.find((r) => r.category === "FOOD");
  const energy = resources.find((r) => r.category === "ENERGY");
  const waterForecast = resource_forecasts.find((f) => f.category === "WATER");
  const energyForecast = resource_forecasts.find((f) => f.category === "ENERGY");

  const envChartData = environment_history.map((r) => ({
    time: formatShortTime(r.recorded_at),
    temp: r.temperature_c,
    humidity: r.humidity_pct,
    wind: r.wind_speed_kmh,
  }));

  const healthChartData = health_history.map((m) => ({
    time: formatShortTime(m.recorded_at),
    hr: m.heart_rate_bpm,
    hydration: m.hydration_pct,
    bodyTemp: m.body_temp_c,
  }));

  const handleAcknowledge = async (alertId) => {
    try {
      await api.post(`/alerts/items/${alertId}/acknowledge/`);
      notifySuccess("Alerte prise en charge.");
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Action impossible."));
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Compass size={24} style={{ color: "var(--sable)" }} />
            Cockpit Numérique — {mission.title}
          </h1>
          <p className="page-subtitle">
            {mission.location_name} • {mission.environment_type} • {mission.weather_condition}
            {lastSyncedAt && ` • Synchro ${formatShortTime(lastSyncedAt)}`}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Badge variant={severityToBadgeVariant(mission.status)}>
            <Activity size={12} />
            Mission : {mission.status_display}
          </Badge>
          {fromCache && <Badge variant="warning">DONNÉES EN CACHE</Badge>}
          <Link to="/ai" className="btn btn-sand btn-sm">
            <Sparkles size={14} />
            EXPLORE AI
          </Link>
          <Link to="/crisis" className="btn btn-ghost btn-sm">
            <Flame size={14} />
            Simulateur de crise
          </Link>
        </div>
      </div>

      {/* Ligne 1 : Météo, GPS, Santé, Alertes */}
      <section className="grid-4">
        <StatCard
          label="Température / Humidité"
          value={`${mission.temperature_c.toFixed(1)}°C`}
          unit={`${mission.humidity_pct.toFixed(0)}% HR`}
          icon={Thermometer}
          subtitle={`Vent : ${mission.wind_speed_kmh.toFixed(0)} km/h`}
          severity={
            mission.temperature_c >= 43 || mission.wind_speed_kmh >= 55
              ? "critical"
              : mission.temperature_c >= 39
              ? "warning"
              : "normal"
          }
          isSimulated={mission.is_weather_simulated}
        />

        <StatCard
          label="Position GPS"
          value={
            latest_position
              ? `${latest_position.latitude.toFixed(4)}`
              : `${mission.base_latitude.toFixed(4)}`
          }
          unit={
            latest_position
              ? `${latest_position.longitude.toFixed(4)}`
              : `${mission.base_longitude.toFixed(4)}`
          }
          icon={MapPin}
          subtitle={
            latest_position
              ? `Alt. ${latest_position.altitude_m} m • ${latest_position.speed_kmh} km/h`
              : "Coordonnées camp de base"
          }
          isSimulated={latest_position?.is_simulated ?? true}
        />

        <StatCard
          label="Santé explorateur"
          value={latest_health ? `${latest_health.heart_rate_bpm}` : "--"}
          unit={latest_health ? `bpm • ${latest_health.body_temp_c.toFixed(1)}°C` : ""}
          icon={HeartPulse}
          subtitle={
            latest_health?.is_anomaly
              ? latest_health.anomaly_reason
              : latest_health
              ? `SpO2 ${latest_health.spo2_pct}% • Hydrat. ${latest_health.hydration_pct}%`
              : "Aucune mesure"
          }
          severity={latest_health?.is_anomaly ? "critical" : "normal"}
          isSimulated={latest_health?.is_simulated ?? false}
        />

        <StatCard
          label="Alertes & Risques"
          value={active_alerts.length}
          unit={active_alerts.length > 1 ? "actives" : "active"}
          icon={ShieldAlert}
          subtitle={
            active_alerts[0]?.title || `${tasks_summary.overdue || 0} tâche(s) en retard`
          }
          severity={
            active_alerts.some((a) => a.severity === "CRITICAL")
              ? "critical"
              : active_alerts.length > 0
              ? "warning"
              : "normal"
          }
        />
      </section>

      {/* Ligne 2 : Eau, Nourriture, Batteries, Vent/Mission */}
      <section className="grid-4">
        <StatCard
          label="Niveau d'eau"
          value={water ? `${water.current_amount}` : "--"}
          unit={water ? `/ ${water.max_capacity} ${water.unit}` : ""}
          icon={Droplets}
          subtitle={
            waterForecast?.adjusted_hours_remaining != null
              ? `Autonomie ajustée ~${waterForecast.adjusted_hours_remaining}h`
              : "Autonomie stable"
          }
          severity={
            water?.status === "CRITICAL"
              ? "critical"
              : water?.status === "WARNING"
              ? "warning"
              : "normal"
          }
          isSimulated={water?.is_simulated}
        />

        <StatCard
          label="Réserves alimentaires"
          value={food ? `${food.current_amount}` : "--"}
          unit={food ? `/ ${food.max_capacity} ${food.unit}` : ""}
          icon={Utensils}
          subtitle={
            food?.estimated_hours_remaining != null
              ? `Autonomie ~${food.estimated_hours_remaining}h`
              : "Stock suivi"
          }
          severity={
            food?.status === "CRITICAL"
              ? "critical"
              : food?.status === "WARNING"
              ? "warning"
              : "normal"
          }
          isSimulated={food?.is_simulated}
        />

        <StatCard
          label="Niveau batteries"
          value={energy ? `${energy.percentage}%` : "--"}
          unit={energy ? `${energy.current_amount} ${energy.unit}` : ""}
          icon={BatteryCharging}
          subtitle={
            energyForecast?.adjusted_hours_remaining != null
              ? `Autonomie ~${energyForecast.adjusted_hours_remaining}h`
              : "Charge nominale"
          }
          severity={
            energy?.status === "CRITICAL"
              ? "critical"
              : energy?.status === "WARNING"
              ? "warning"
              : "normal"
          }
          isSimulated={energy?.is_simulated}
        />

        <StatCard
          label="État sortie & Vent"
          value={`${mission.wind_speed_kmh.toFixed(0)}`}
          unit="km/h"
          icon={Wind}
          subtitle={
            latest_sortie
              ? `Sortie : ${latest_sortie.readiness_display} (${latest_sortie.operational_score}%)`
              : "Aucune validation sortie"
          }
          severity={mission.wind_speed_kmh >= 50 ? "critical" : "normal"}
          isSimulated={mission.is_weather_simulated}
        />
      </section>

      {/* Graphiques interactifs Recharts */}
      <section className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Thermometer size={18} />
              Télémétrie environnementale
            </h2>
            <DataSourceBadge isSimulated={mission.is_weather_simulated} />
          </div>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <AreaChart data={envChartData}>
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
                <Area
                  type="monotone"
                  dataKey="temp"
                  name="Température (°C)"
                  stroke="#e2b04a"
                  fill="rgba(226,176,74,0.2)"
                />
                <Area
                  type="monotone"
                  dataKey="wind"
                  name="Vent (km/h)"
                  stroke="#e0874f"
                  fill="rgba(224,135,79,0.14)"
                />
                <Area
                  type="monotone"
                  dataKey="humidity"
                  name="Humidité (%)"
                  stroke="#7db89b"
                  fill="rgba(125,184,155,0.16)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <HeartPulse size={18} />
              Courbe biométrique explorateur
            </h2>
            <Link to="/health" className="btn btn-ghost btn-sm">
              Module Santé
            </Link>
          </div>
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <LineChart data={healthChartData}>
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
                <Line
                  type="monotone"
                  dataKey="hr"
                  name="Fréquence cardiaque (bpm)"
                  stroke="#e46a8a"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="hydration"
                  name="Hydratation (%)"
                  stroke="#7db89b"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Robots, Alertes actives & Statut opérationnel */}
      <section className="grid-3">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Bot size={18} />
              Flotte robots
            </h2>
            <Link to="/robots" className="btn btn-ghost btn-sm">
              Détails
            </Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {robots.map((robot) => (
              <div
                key={robot.id}
                style={{
                  padding: 12,
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(255,255,255,0.6)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong style={{ color: "var(--sable-100)" }}>{robot.code}</strong>
                  <div style={{ display: "flex", gap: 6 }}>
                    <Badge variant={severityToBadgeVariant(robot.status)}>
                      {robot.status_display}
                    </Badge>
                    {robot.is_simulated && <Badge variant="simulated">SIMULÉ</Badge>}
                  </div>
                </div>
                <div style={{ fontSize: "0.8rem", color: "var(--texte-secondaire)", margin: "4px 0" }}>
                  {robot.role_description}
                </div>
                <div className="mono" style={{ fontSize: "0.8rem", color: "var(--sable)" }}>
                  Batterie {robot.battery_pct}% • Signal {robot.signal_strength_pct}% •{" "}
                  {robot.temperature_c}°C
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldAlert size={18} />
              Alertes actives ({active_alerts.length})
            </h2>
            <Link to="/security" className="btn btn-ghost btn-sm">
              Sécurité
            </Link>
          </div>
          {active_alerts.length === 0 ? (
            <p style={{ color: "var(--vert-300)", fontSize: "0.9rem", margin: 0 }}>
              Aucune alerte active — situation nominale.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {active_alerts.slice(0, 4).map((al) => (
                <div
                  key={al.id}
                  style={{
                    padding: 10,
                    borderRadius: "var(--radius-sm)",
                    background: "rgba(255,255,255,0.6)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 6, marginBottom: 4 }}>
                    <Badge variant={severityToBadgeVariant(al.severity)}>{al.severity_display}</Badge>
                    {al.is_simulated && <Badge variant="simulated">SIMULÉE</Badge>}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: "0.86rem" }}>{al.title}</div>
                  <div style={{ fontSize: "0.78rem", color: "var(--texte-secondaire)", margin: "4px 0 8px" }}>
                    {al.message}
                  </div>
                  {al.status === "ACTIVE" && !isOffline && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleAcknowledge(al.id)}
                    >
                      Prendre en charge
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <PackageCheck size={18} />
              Mission &amp; Check-list
            </h2>
            <Link to="/tasks" className="btn btn-ghost btn-sm">
              Tâches
            </Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem" }}>
              <span>Tâches terminées</span>
              <strong className="mono">
                {tasks_summary.done || 0} / {tasks_summary.total || 0}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem" }}>
              <span>Tâches en retard</span>
              <Badge variant={(tasks_summary.overdue || 0) > 0 ? "critical" : "ok"}>
                <CheckSquare size={12} />
                {tasks_summary.overdue || 0}
              </Badge>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem" }}>
              <span>Préparation sortie</span>
              <Badge variant={severityToBadgeVariant(latest_sortie?.readiness_status)}>
                {latest_sortie ? `${latest_sortie.operational_score}%` : "À évaluer"}
              </Badge>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
              <Link to="/navigation" className="btn btn-primary btn-sm">
                <Compass size={14} />
                Ouvrir la carte
              </Link>
              <Link to="/sorties" className="btn btn-ghost btn-sm">
                Contrôle départ
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

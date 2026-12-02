import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, MapPin, PackageCheck, Radio, ShieldAlert, UserCheck } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, severityToBadgeVariant } from "../components/ui/Badge";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { StatCard } from "../components/ui/StatCard";

export function ControlCenterPage() {
  const { isControlCenter } = useAuth();
  const { mission, cockpit, loading, refresh } = useMissionData();
  const { isOffline } = useOffline();
  const { notifySuccess, notifyError } = useToast();

  const [statusVal, setStatusVal] = useState(mission?.status || "ACTIVE");
  const [weatherNote, setWeatherNote] = useState(mission?.weather_condition || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mission) {
      setStatusVal(mission.status);
      setWeatherNote(mission.weather_condition);
    }
  }, [mission]);

  if (loading && !cockpit) {
    return <LoadingSpinner label="Connexion au Centre de contrôle…" />;
  }

  if (!cockpit) return null;

  const { latest_position, latest_health, active_alerts = [], recent_incidents = [], equipment_items = [] } = cockpit;
  const faultyEq = equipment_items.filter((e) => e.status !== "OPERATIONAL").length;

  const handleUpdateMission = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    setSaving(true);
    try {
      await api.patch(`/missions/list/${mission.id}/`, {
        status: statusVal,
        weather_condition: weatherNote,
      });
      notifySuccess("Directive mission mise à jour.");
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Modification réservée au centre de contrôle."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Radio size={24} style={{ color: "var(--vert-300)" }} />
            Centre de Contrôle &amp; Supervision
          </h1>
          <p className="page-subtitle">
            Suivi temps réel de l&apos;explorateur{" "}
            {mission.explorer_callsign || mission.explorer_username || "(non assigné)"},
            alertes, incidents et parc équipements.
          </p>
        </div>
        <Badge variant={isControlCenter ? "ok" : "info"}>
          {isControlCenter ? "Mode Superviseur (Écriture autorisée)" : "Lecture seule explorateur"}
        </Badge>
      </div>

      <section className="grid-4">
        <StatCard
          label="Explorateur suivi"
          value={mission.explorer_callsign || mission.explorer_username || "Non assigné"}
          icon={UserCheck}
          subtitle={
            latest_health
              ? `FC ${latest_health.heart_rate_bpm} bpm • ${latest_health.body_temp_c.toFixed(1)}°C`
              : "Aucune constante"
          }
          severity={latest_health?.is_anomaly ? "critical" : "normal"}
        />
        <StatCard
          label="Dernier relèvement"
          value={latest_position ? `${latest_position.latitude.toFixed(4)}` : "--"}
          unit={latest_position ? `${latest_position.longitude.toFixed(4)}` : ""}
          icon={MapPin}
          subtitle={latest_position ? `Vitesse ${latest_position.speed_kmh} km/h` : "Camp de base"}
        />
        <StatCard
          label="Alertes à traiter"
          value={active_alerts.length}
          icon={ShieldAlert}
          subtitle={`${recent_incidents.length} incident(s) récent(s)`}
          severity={active_alerts.length > 0 ? "warning" : "normal"}
        />
        <StatCard
          label="État équipements"
          value={`${equipment_items.length - faultyEq}/${equipment_items.length}`}
          unit="OK"
          icon={PackageCheck}
          subtitle={faultyEq > 0 ? `${faultyEq} dégradé(s) ou en panne` : "Parc 100% opérationnel"}
          severity={faultyEq > 0 ? "warning" : "normal"}
        />
      </section>

      <div className="grid-2">
        <form className="card form-grid" onSubmit={handleUpdateMission}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h2 className="card-title">
              <Activity size={18} />
              Pilotage de la mission ({mission.code})
            </h2>
          </div>
          <div className="form-field">
            <label className="form-label">Statut opérationnel</label>
            <select
              className="select"
              value={statusVal}
              onChange={(e) => setStatusVal(e.target.value)}
              disabled={!isControlCenter || isOffline}
            >
              <option value="PLANNING">En préparation</option>
              <option value="ACTIVE">Active</option>
              <option value="CRITICAL">Alerte critique</option>
              <option value="COMPLETED">Terminée</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">Bulletin météo / consigne</label>
            <input
              className="input"
              value={weatherNote}
              onChange={(e) => setWeatherNote(e.target.value)}
              disabled={!isControlCenter || isOffline}
            />
          </div>
          {isControlCenter ? (
            <button type="submit" className="btn btn-primary" disabled={saving || isOffline}>
              Diffuser la mise à jour
            </button>
          ) : (
            <div style={{ fontSize: "0.84rem", color: "var(--texte-secondaire)" }}>
              Connectez-vous avec le compte <strong>control</strong> pour modifier le statut global de la mission.
            </div>
          )}
        </form>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Derniers incidents &amp; équipements</h2>
            <Link to="/security" className="btn btn-ghost btn-sm">
              Ouvrir Sécurité
            </Link>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {recent_incidents.slice(0, 3).map((inc) => (
              <div
                key={inc.id}
                style={{
                  padding: 10,
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(255,255,255,0.6)",
                  border: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div>
                  <strong style={{ fontSize: "0.88rem" }}>{inc.title}</strong>
                  <div style={{ fontSize: "0.78rem", color: "var(--texte-secondaire)" }}>
                    {inc.location_label || "Terrain"}
                  </div>
                </div>
                <Badge variant={severityToBadgeVariant(inc.status)}>{inc.status_display}</Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

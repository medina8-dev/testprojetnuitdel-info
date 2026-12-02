import { useEffect, useState } from "react";
import {
  BatteryWarning,
  Droplet,
  Flame,
  RadioTower,
  RotateCcw,
  ShieldAlert,
  ThermometerSun,
  Wind,
} from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, severityToBadgeVariant } from "../components/ui/Badge";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";

const SCENARIO_ICONS = {
  HEATSTROKE: ThermometerSun,
  SANDSTORM: Wind,
  SNAKE: ShieldAlert,
  CRITICAL_BATTERY: BatteryWarning,
  WATER_SHORTAGE: Droplet,
  COMM_LOSS: RadioTower,
};

export function CrisisSimulatorPage() {
  const { mission, refresh } = useMissionData();
  const { isOffline } = useOffline();
  const { notifyWarning, notifySuccess, notifyError } = useToast();

  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState("");
  const [lastResult, setLastResult] = useState(null);

  useEffect(() => {
    if (isOffline) {
      setLoading(false);
      return;
    }
    api
      .get("/alerts/items/crisis-scenarios/")
      .then((res) => setScenarios(res.data || []))
      .catch((err) => notifyError(extractApiError(err, "Chargement impossible.")))
      .finally(() => setLoading(false));
  }, [isOffline]);

  const handleSimulate = async (code) => {
    if (!mission?.id) return;
    setTriggering(code);
    try {
      const { data } = await api.post("/alerts/items/simulate-crisis/", {
        mission: mission.id,
        scenario: code,
      });
      setLastResult(data);
      notifyWarning(`Crise simulée déclenchée : ${data.scenario.label}`, "Simulation active");
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Échec de la simulation."));
    } finally {
      setTriggering("");
    }
  };

  const handleReset = async () => {
    if (!mission?.id) return;
    setTriggering("RESET");
    try {
      await api.post("/alerts/items/reset-simulation/", { mission: mission.id });
      setLastResult(null);
      notifySuccess("Simulations clôturées et état nominal rétabli.");
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Réinitialisation impossible."));
    } finally {
      setTriggering("");
    }
  };

  if (loading) {
    return <LoadingSpinner label="Chargement des scénarios de crise…" />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Flame size={24} style={{ color: "var(--orange)" }} />
            Simulateur de Crise (Entraînement &amp; Démo)
          </h1>
          <p className="page-subtitle">
            Déclenche des scénarios critiques marqués SIMULÉS avec cascade d&apos;alertes et procédures.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={handleReset}
          disabled={Boolean(triggering) || isOffline}
        >
          <RotateCcw size={16} />
          Réinitialiser l&apos;état nominal
        </button>
      </div>

      {lastResult && (
        <div
          className="card"
          style={{
            borderColor: "rgba(214,69,107,0.45)",
            background: "linear-gradient(155deg, rgba(252,220,229,0.9), rgba(255,255,255,0.75))",
          }}
        >
          <div className="card-header">
            <h2 className="card-title">
              Réaction système — {lastResult.scenario.label}
            </h2>
            <Badge variant="simulated">SIMULATION ACTIVE</Badge>
          </div>
          <ul style={{ margin: "0 0 12px", paddingLeft: 18, color: "var(--sable-100)" }}>
            {lastResult.reactions.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
          <div
            style={{
              padding: 12,
              borderRadius: "var(--radius-sm)",
              background: "rgba(228,242,235,0.9)",
              border: "1px solid rgba(125,184,155,0.45)",
              whiteSpace: "pre-line",
              fontSize: "0.88rem",
            }}
          >
            <strong style={{ color: "var(--vert-300)" }}>Procédure de réponse prévue :</strong>
            {"\n"}
            {lastResult.scenario.procedure}
          </div>
        </div>
      )}

      <section className="grid-3">
        {scenarios.map((sc) => {
          const Icon = SCENARIO_ICONS[sc.code] || Flame;
          return (
            <article key={sc.code} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div className="stat-icon">
                  <Icon size={18} />
                </div>
                <Badge variant={severityToBadgeVariant(sc.severity)}>{sc.severity}</Badge>
              </div>
              <h3 style={{ margin: 0, fontSize: "1.05rem", color: "var(--sable-100)" }}>{sc.label}</h3>
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--texte-secondaire)", flex: 1 }}>
                {sc.description}
              </p>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => handleSimulate(sc.code)}
                disabled={Boolean(triggering) || isOffline}
              >
                {triggering === sc.code ? "Déclenchement…" : "Simuler ce scénario"}
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}

import { useState } from "react";
import { Bot, Database, Send, Sparkles } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge } from "../components/ui/Badge";

const QUICK_PROMPTS = [
  "Quel est mon niveau d'eau et mon autonomie estimée ?",
  "Y a-t-il des alertes actives ou anomalies de santé ?",
  "Quel est l'état des robots QrX16 et CH2019 ?",
  "Quelles tâches sont en retard et suis-je prêt pour une sortie ?",
];

function buildOfflineAnswer(cockpit, question) {
  if (!cockpit) {
    return {
      answer: "Aucune donnée locale en cache pour répondre hors connexion.",
      sources: ["Cache local vide"],
    };
  }
  const { mission, latest_health, resources = [], active_alerts = [], robots = [], tasks_summary = {} } = cockpit;
  const water = resources.find((r) => r.category === "WATER");
  return {
    answer:
      `[Mode hors connexion — synthèse du cache local]\n\n` +
      `• Mission ${mission.code} (${mission.status_display}) : ${mission.temperature_c}°C, vent ${mission.wind_speed_kmh} km/h.\n` +
      `• Eau : ${water ? `${water.current_amount}/${water.max_capacity} ${water.unit}` : "N/A"}.\n` +
      `• Santé : ${latest_health ? `${latest_health.heart_rate_bpm} bpm / ${latest_health.body_temp_c}°C` : "N/A"}.\n` +
      `• Alertes actives : ${active_alerts.length} • Tâches en retard : ${tasks_summary.overdue || 0}.\n` +
      `• Robots : ${robots.map((r) => `${r.code} (${r.battery_pct}%)`).join(", ") || "aucun"}.\n\n` +
      `Question analysée localement : « ${question} »`,
    sources: ["Snapshot hors connexion local"],
  };
}

export function ExploreAiPage() {
  const { mission, cockpit } = useMissionData();
  const { isOffline } = useOffline();
  const { notifyError } = useToast();

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text:
        "Bonjour. Je suis **EXPLORE AI**. Pose-moi une question sur ta mission, ta santé, " +
        "tes réserves d'eau/énergie, tes tâches en retard, tes robots QrX16/CH2019 ou tes alertes. " +
        "Toutes mes réponses s'appuient uniquement sur les données enregistrées dans l'application.",
      sources: ["Système Explorer Assist"],
    },
  ]);

  const askQuestion = async (promptText) => {
    const clean = (promptText ?? question).trim();
    if (!clean || !mission?.id) return;

    setMessages((prev) => [...prev, { role: "user", text: clean }]);
    setQuestion("");

    if (isOffline) {
      const local = buildOfflineAnswer(cockpit, clean);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: local.answer, sources: local.sources },
      ]);
      return;
    }

    setAsking(true);
    try {
      const { data } = await api.post("/missions/explore-ai/", {
        mission: mission.id,
        question: clean,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.answer,
          sources: data.sources || [],
          timestamp: data.generated_at,
        },
      ]);
    } catch (err) {
      notifyError(extractApiError(err, "EXPLORE AI indisponible."));
    } finally {
      setAsking(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Sparkles size={24} style={{ color: "var(--sable)" }} />
            EXPLORE AI — Assistant Mission Intelligent
          </h1>
          <p className="page-subtitle">
            Analyse en langage naturel strictement reliée aux données réelles de la mission {mission?.code}.
          </p>
        </div>
        <Badge variant="ok">
          <Database size={12} />
          Données sourcées (zéro invention)
        </Badge>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => askQuestion(p)}
            disabled={asking}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: 460, overflowY: "auto", paddingRight: 4 }}>
          {messages.map((msg, idx) => (
            <div
              key={idx}
              style={{
                alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "85%",
                padding: "12px 15px",
                borderRadius: "var(--radius-md)",
                background:
                  msg.role === "user"
                    ? "linear-gradient(120deg, #fde3ec, #fdf0cf)"
                    : "rgba(255,255,255,0.7)",
                border: "1px solid var(--border-subtle)",
                whiteSpace: "pre-line",
                fontSize: "0.9rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, fontSize: "0.75rem", color: "var(--sable)" }}>
                {msg.role === "assistant" && <Bot size={14} />}
                <strong>{msg.role === "user" ? "Explorateur" : "EXPLORE AI"}</strong>
              </div>
              <div>{msg.text}</div>
              {msg.sources?.length > 0 && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {msg.sources.map((src) => (
                    <Badge key={src} variant="info">
                      {src}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion();
          }}
          style={{ display: "flex", gap: 10 }}
        >
          <input
            className="input"
            placeholder="Pose une question sur la mission, la santé, l'eau, les tâches ou les robots…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={asking}
          />
          <button type="submit" className="btn btn-sand" disabled={asking || !question.trim()}>
            <Send size={16} />
            {asking ? "Analyse…" : "Interroger"}
          </button>
        </form>
      </div>
    </div>
  );
}

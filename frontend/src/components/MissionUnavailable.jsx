import { useState } from "react";
import { AlertTriangle, Database, Plus, RefreshCw, WifiOff } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";

/**
 * Affiché à la place des pages lorsque le cockpit ne peut pas être chargé :
 * base vide (aucune mission), backend arrêté ou hors connexion sans cache.
 * Auparavant chaque page restait bloquée sur un spinner infini.
 */
export function MissionUnavailable() {
  const { isControlCenter } = useAuth();
  const { error, noMission, bootstrapDemo, refresh } = useMissionData();
  const { isOffline, checkBackend } = useOffline();
  const { notifySuccess, notifyError } = useToast();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    code: "",
    title: "",
    location_name: "",
    base_latitude: 31.1492,
    base_longitude: -3.9985,
  });

  const handleBootstrap = async () => {
    setBusy(true);
    const res = await bootstrapDemo();
    setBusy(false);
    if (res.ok) notifySuccess("Mission de démonstration EXP-ERG-04 initialisée.");
    else notifyError(res.error);
  };

  const handleRetry = async () => {
    setBusy(true);
    await checkBackend();
    await refresh();
    setBusy(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/missions/list/", {
        ...form,
        code: form.code.trim(),
        title: form.title.trim(),
        location_name: form.location_name.trim(),
        base_latitude: Number(form.base_latitude),
        base_longitude: Number(form.base_longitude),
        status: "ACTIVE",
      });
      notifySuccess("Mission créée.");
      await refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Création de la mission impossible."));
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  if (!noMission) {
    return (
      <div className="card" style={{ maxWidth: 640, margin: "40px auto" }}>
        <div className="card-header">
          <h1 className="card-title" style={{ fontSize: "1.15rem" }}>
            {isOffline ? <WifiOff size={19} /> : <AlertTriangle size={19} />}
            Données de mission indisponibles
          </h1>
        </div>
        <p style={{ color: "var(--texte-secondaire)", marginTop: 0 }}>
          {error || "Impossible de charger les données de mission."}
        </p>
        <p style={{ color: "var(--texte-attenue)", fontSize: "0.85rem" }}>
          Vérifiez que le backend Django tourne (<code>python manage.py runserver</code>) sur
          http://127.0.0.1:8000, puis réessayez.
        </p>
        <button type="button" className="btn btn-sand" onClick={handleRetry} disabled={busy}>
          <RefreshCw size={15} />
          {busy ? "Nouvelle tentative…" : "Réessayer"}
        </button>
      </div>
    );
  }

  return (
    <div className="grid-2" style={{ alignItems: "start", maxWidth: 1040, margin: "24px auto" }}>
      <div className="card">
        <div className="card-header">
          <h1 className="card-title" style={{ fontSize: "1.15rem" }}>
            <Database size={19} />
            Aucune mission en base
          </h1>
        </div>
        <p style={{ color: "var(--texte-secondaire)", marginTop: 0 }}>
          La base de données ne contient encore aucune mission : les modules (cockpit, santé,
          ressources, robots…) ont besoin d&apos;une mission active pour fonctionner.
        </p>
        <p style={{ color: "var(--texte-attenue)", fontSize: "0.85rem" }}>
          Chargez le jeu de démonstration complet (mission EXP-ERG-04, robots QrX16 &amp;
          CH2019, ressources, tâches, alertes) — équivalent de{" "}
          <code>python manage.py seed_explorer_assist</code>.
        </p>
        <button type="button" className="btn btn-primary" onClick={handleBootstrap} disabled={busy}>
          <Database size={15} />
          {busy ? "Initialisation…" : "Initialiser la mission de démonstration"}
        </button>
      </div>

      {isControlCenter && (
        <form className="card form-grid" onSubmit={handleCreate}>
          <div className="card-header">
            <h2 className="card-title">
              <Plus size={17} />
              Créer une mission vierge
            </h2>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="m-code">Code</label>
              <input id="m-code" className="input" placeholder="EXP-001" value={form.code} onChange={set("code")} required />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="m-loc">Lieu</label>
              <input id="m-loc" className="input" value={form.location_name} onChange={set("location_name")} required />
            </div>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="m-title">Intitulé</label>
            <input id="m-title" className="input" value={form.title} onChange={set("title")} required />
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="m-lat">Latitude camp</label>
              <input id="m-lat" type="number" step="any" className="input" value={form.base_latitude} onChange={set("base_latitude")} required />
            </div>
            <div className="form-field">
              <label className="form-label" htmlFor="m-lon">Longitude camp</label>
              <input id="m-lon" type="number" step="any" className="input" value={form.base_longitude} onChange={set("base_longitude")} required />
            </div>
          </div>
          <button type="submit" className="btn btn-sand" disabled={busy}>
            Créer la mission
          </button>
        </form>
      )}
    </div>
  );
}

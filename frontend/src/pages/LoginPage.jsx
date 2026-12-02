import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Compass, Cpu, Lock, ShieldCheck, UserPlus } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { Badge } from "../components/ui/Badge";

export function LoginPage() {
  const { login, register, isAuthenticated } = useAuth();
  const { notifySuccess } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [apiStatus, setApiStatus] = useState({ checked: false, ok: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [regForm, setRegForm] = useState({
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    callsign: "",
    role: "EXPLORER",
    password: "",
    password_confirm: "",
  });

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    api
      .get("/ping/")
      .then(() => setApiStatus({ checked: true, ok: true }))
      .catch(() => setApiStatus({ checked: true, ok: false }));
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await login(loginForm.username.trim(), loginForm.password);
    setSubmitting(false);
    if (res.ok) {
      notifySuccess(`Bienvenue ${res.user.callsign || res.user.username}`, "Session ouverte");
      navigate("/", { replace: true });
    } else {
      setError(res.error);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (regForm.password !== regForm.password_confirm) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    setSubmitting(true);
    const res = await register({
      ...regForm,
      username: regForm.username.trim(),
      email: regForm.email.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      notifySuccess("Compte créé et session initialisée.", "Inscription réussie");
      navigate("/", { replace: true });
    } else {
      setError(res.error);
    }
  };

  const fillDemo = (username, password) => {
    setMode("login");
    setError("");
    setLoginForm({ username, password });
  };

  return (
    <div className="auth-screen">
      <section className="auth-hero">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
            <div className="brand-emblem" style={{ width: 46, height: 46 }}>
              <Cpu size={24} />
            </div>
            <div>
              <div style={{ fontWeight: 800, letterSpacing: "0.08em", color: "var(--sable)" }}>
                EXPLORER ASSIST
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--texte-secondaire)" }}>
                Système intégré de télémétrie & survie en milieu extrême
              </div>
            </div>
          </div>

          <h1
            style={{
              fontSize: "clamp(1.9rem, 3vw, 2.7rem)",
              lineHeight: 1.15,
              color: "var(--sable-100)",
              margin: "0 0 16px",
            }}
          >
            Centre de contrôle scientifique pour missions d&apos;exploration.
          </h1>
          <p style={{ color: "var(--texte-secondaire)", maxWidth: 520, fontSize: "1rem" }}>
            Supervisez en temps réel les constantes vitales, les réserves d&apos;eau et
            d&apos;énergie, la cartographie GPS, la flotte de robots QrX16 &amp; CH2019 et
            l&apos;assistant EXPLORE AI.
          </p>
        </div>

        <div className="grid-3" style={{ gap: 12 }}>
          <div className="card" style={{ padding: 14 }}>
            <Compass size={18} style={{ color: "var(--sable)", marginBottom: 6 }} />
            <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>Cockpit unifié</div>
            <div style={{ fontSize: "0.78rem", color: "var(--texte-secondaire)" }}>
              Météo, GPS, santé &amp; autonomie en un regard.
            </div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <ShieldCheck size={18} style={{ color: "var(--vert-300)", marginBottom: 6 }} />
            <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>Sécurité &amp; SOS</div>
            <div style={{ fontSize: "0.78rem", color: "var(--texte-secondaire)" }}>
              Détection d&apos;anomalies et alertes géolocalisées.
            </div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <Cpu size={18} style={{ color: "var(--sable)", marginBottom: 6 }} />
            <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>Robots &amp; IA</div>
            <div style={{ fontSize: "0.78rem", color: "var(--texte-secondaire)" }}>
              Télémétrie QrX16 / CH2019 et assistant contextuel.
            </div>
          </div>
        </div>
      </section>

      <section className="auth-card-wrap">
        <div className="auth-card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 18,
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <h2 style={{ margin: 0, color: "var(--sable-100)", fontSize: "1.3rem" }}>
              {mode === "login" ? "Accès poste de mission" : "Créer un profil opérateur"}
            </h2>
            {apiStatus.checked && (
              <Badge variant={apiStatus.ok ? "ok" : "critical"}>
                {apiStatus.ok ? "API Django active" : "API hors ligne"}
              </Badge>
            )}
          </div>

          <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
            <button
              type="button"
              className={`btn ${mode === "login" ? "btn-sand" : "btn-ghost"}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              <Lock size={15} />
              Connexion
            </button>
            <button
              type="button"
              className={`btn ${mode === "register" ? "btn-sand" : "btn-ghost"}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              <UserPlus size={15} />
              Inscription
            </button>
          </div>

          {mode === "login" ? (
            <form className="form-grid" onSubmit={handleLogin}>
              <div className="form-field">
                <label className="form-label" htmlFor="login-username">
                  Identifiant
                </label>
                <input
                  id="login-username"
                  className="input"
                  value={loginForm.username}
                  onChange={(e) => setLoginForm((f) => ({ ...f, username: e.target.value }))}
                  placeholder="explorer ou control"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="login-password">
                  Mot de passe
                </label>
                <input
                  id="login-password"
                  type="password"
                  className="input"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••"
                  required
                />
              </div>

              {error && <div className="form-error">{error}</div>}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Authentification…" : "Ouvrir le cockpit"}
              </button>

              <div
                style={{
                  borderTop: "1px solid var(--border-subtle)",
                  paddingTop: 14,
                  marginTop: 4,
                }}
              >
                <div
                  style={{
                    fontSize: "0.78rem",
                    color: "var(--texte-attenue)",
                    marginBottom: 8,
                  }}
                >
                  Comptes de démonstration pré-chargés :
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => fillDemo("explorer", "Explorer2026!")}
                  >
                    Explorateur (NOMAD-01)
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => fillDemo("control", "Control2026!")}
                  >
                    Centre de contrôle
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <form className="form-grid" onSubmit={handleRegister}>
              <div className="grid-2" style={{ gap: 10 }}>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-username">
                    Identifiant
                  </label>
                  <input
                    id="reg-username"
                    className="input"
                    value={regForm.username}
                    onChange={(e) => setRegForm((f) => ({ ...f, username: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-callsign">
                    Indicatif radio
                  </label>
                  <input
                    id="reg-callsign"
                    className="input"
                    placeholder="NOMAD-02"
                    value={regForm.callsign}
                    onChange={(e) => setRegForm((f) => ({ ...f, callsign: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-email">
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    className="input"
                    value={regForm.email}
                    onChange={(e) => setRegForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-role">
                    Rôle mission
                  </label>
                  <select
                    id="reg-role"
                    className="select"
                    value={regForm.role}
                    onChange={(e) => setRegForm((f) => ({ ...f, role: e.target.value }))}
                  >
                    <option value="EXPLORER">Explorateur terrain</option>
                    <option value="CONTROL_CENTER">Centre de contrôle</option>
                  </select>
                </div>
              </div>

              <div className="grid-2" style={{ gap: 10 }}>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-pass">
                    Mot de passe (8+ car.)
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    className="input"
                    minLength={8}
                    value={regForm.password}
                    onChange={(e) => setRegForm((f) => ({ ...f, password: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="reg-pass2">
                    Confirmation
                  </label>
                  <input
                    id="reg-pass2"
                    type="password"
                    className="input"
                    minLength={8}
                    value={regForm.password_confirm}
                    onChange={(e) =>
                      setRegForm((f) => ({ ...f, password_confirm: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              {error && <div className="form-error">{error}</div>}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Création du profil…" : "Créer le compte"}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

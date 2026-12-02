import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  CheckSquare,
  Compass,
  Cpu,
  Flame,
  Gauge,
  HeartPulse,
  LogOut,
  Menu,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  User as UserIcon,
  Wifi,
  WifiOff,
  Droplets,
} from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, severityToBadgeVariant } from "../components/ui/Badge";
import { ConfirmSosModal } from "../components/ui/ConfirmSosModal";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { MissionUnavailable } from "../components/MissionUnavailable";

export function AppLayout() {
  const { user, logout } = useAuth();
  const {
    missions,
    selectedMissionId,
    setSelectedMissionId,
    cockpit,
    refresh,
    fromCache,
    loading: missionLoading,
  } = useMissionData();
  const { isOffline, manualOffline, setManualOffline, queuedActions, syncQueue, syncing } =
    useOffline();
  const { notifySuccess, notifyError, notifyInfo } = useToast();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);

  const activeAlerts = cockpit?.active_alerts || [];
  const overdueTasks = cockpit?.tasks_summary?.overdue || 0;
  const mission = cockpit?.mission;

  const navGroups = [
    {
      label: "Pilotage",
      items: [
        { to: "/", label: "Cockpit", icon: Gauge, end: true },
        { to: "/control-center", label: "Centre de contrôle", icon: Radio },
        { to: "/navigation", label: "Navigation", icon: Compass },
      ],
    },
    {
      label: "Terrain & Survie",
      items: [
        { to: "/health", label: "Santé", icon: HeartPulse },
        { to: "/resources", label: "Ressources", icon: Droplets },
        {
          to: "/tasks",
          label: "Check-list",
          icon: CheckSquare,
          badge: overdueTasks > 0 ? overdueTasks : null,
        },
        { to: "/sorties", label: "Préparation sorties", icon: PackageCheck },
      ],
    },
    {
      label: "Flotte & Sécurité",
      items: [
        { to: "/robots", label: "Flotte robots", icon: Bot },
        {
          to: "/security",
          label: "Sécurité & Alertes",
          icon: ShieldAlert,
          badge: activeAlerts.length > 0 ? activeAlerts.length : null,
        },
      ],
    },
    {
      label: "Innovations",
      items: [
        { to: "/ai", label: "EXPLORE AI", icon: Sparkles },
        { to: "/crisis", label: "Simulation de crise", icon: Flame },
      ],
    },
  ];

  const handleAcknowledgeAlert = async (alertId) => {
    try {
      await api.post(`/alerts/items/${alertId}/acknowledge/`);
      notifySuccess("Alerte prise en charge.");
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible de prendre en charge l'alerte."));
    }
  };

  const handleSyncOffline = async () => {
    const res = await syncQueue();
    if (res.synced > 0) {
      notifySuccess(`${res.synced} action(s) hors connexion synchronisée(s).`);
      refresh();
    } else if (res.failed > 0) {
      notifyError(`${res.failed} action(s) n'ont pas encore pu être synchronisées.`);
    }
  };

  const handleToggleOfflineTest = () => {
    const next = !manualOffline;
    setManualOffline(next);
    notifyInfo(
      next
        ? "Mode hors connexion activé : consultation via cache local et mise en file des actions."
        : "Retour en ligne demandé — reconnexion au serveur…"
    );
  };

  return (
    <div className="app-shell">
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}
      >
        <div className="sidebar-brand">
          <div className="brand-mark">
            <div className="brand-emblem">
              <Cpu size={20} />
            </div>
            <div className="brand-text">
              <span className="brand-title">EXPLORER ASSIST</span>
              <span className="brand-subtitle">Mission Control</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-icon desktop-only"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Déplier la barre latérale" : "Replier la barre latérale"}
            title={collapsed ? "Déplier" : "Replier"}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Navigation principale">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={18} strokeWidth={2} />
                    <span className="nav-label">{item.label}</span>
                    {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-info" style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.84rem" }}>
              <UserIcon size={14} style={{ color: "var(--sable)" }} />
              <strong
                style={{
                  color: "var(--sable-100)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {user?.callsign || user?.username}
              </strong>
            </div>
            <div style={{ fontSize: "0.73rem", color: "var(--texte-attenue)" }}>
              {user?.role_display}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => {
              logout();
              navigate("/login");
            }}
            title="Se déconnecter"
            aria-label="Se déconnecter"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className={`app-main ${collapsed ? "sidebar-collapsed" : ""}`}>
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-icon mobile-only"
              onClick={() => setMobileOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu size={19} />
            </button>

            {missions.length > 0 && (
              <select
                className="select"
                aria-label="Mission active"
                value={selectedMissionId || mission?.id || ""}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setSelectedMissionId(id);
                  refresh(id);
                }}
                style={{ maxWidth: 260, padding: "7px 10px", fontSize: "0.85rem" }}
              >
                {missions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} — {m.location_name}
                  </option>
                ))}
              </select>
            )}

            {mission && (
              <Badge variant={severityToBadgeVariant(mission.status)}>
                <Activity size={12} />
                {mission.status_display}
              </Badge>
            )}
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleToggleOfflineTest}
              title="Basculer le mode hors connexion"
            >
              <span className={`pulse-dot ${isOffline ? "offline" : ""}`} />
              {isOffline ? <WifiOff size={15} /> : <Wifi size={15} />}
              <span className="desktop-only">
                {isOffline ? "Hors ligne" : fromCache ? "Cache" : "Liaison OK"}
              </span>
            </button>

            {!isOffline && queuedActions.length > 0 && (
              <button
                type="button"
                className="btn btn-sand btn-sm"
                onClick={handleSyncOffline}
                disabled={syncing}
              >
                <RefreshCw size={14} />
                Sync ({queuedActions.length})
              </button>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => refresh()}
              title="Actualiser la télémétrie"
              aria-label="Actualiser la télémétrie"
            >
              <RefreshCw size={17} />
            </button>

            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Centre de notifications"
                title="Alertes actives"
              >
                <Bell size={18} />
                {activeAlerts.length > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: -4,
                      right: -4,
                      minWidth: 18,
                      height: 18,
                      borderRadius: 999,
                      background: "var(--rouge)",
                      color: "#fff",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      display: "grid",
                      placeItems: "center",
                      padding: "0 4px",
                    }}
                  >
                    {activeAlerts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="notif-popover">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 10,
                    }}
                  >
                    <strong style={{ color: "var(--sable)" }}>
                      Alertes actives ({activeAlerts.length})
                    </strong>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/security");
                      }}
                    >
                      Tout voir
                    </button>
                  </div>

                  {activeAlerts.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--texte-secondaire)" }}>
                      Aucune alerte active pour cette mission.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {activeAlerts.slice(0, 5).map((al) => (
                        <div
                          key={al.id}
                          style={{
                            padding: 10,
                            borderRadius: "var(--radius-sm)",
                            background: "rgba(255,255,255,0.6)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: 8,
                              marginBottom: 4,
                            }}
                          >
                            <Badge variant={severityToBadgeVariant(al.severity)}>
                              {al.severity_display}
                            </Badge>
                            {al.is_simulated && <Badge variant="simulated">SIMULÉE</Badge>}
                          </div>
                          <div style={{ fontWeight: 600, fontSize: "0.86rem" }}>{al.title}</div>
                          <div
                            style={{
                              fontSize: "0.79rem",
                              color: "var(--texte-secondaire)",
                              margin: "4px 0 8px",
                            }}
                          >
                            {al.message}
                          </div>
                          {al.status === "ACTIVE" && !isOffline && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleAcknowledgeAlert(al.id)}
                            >
                              Prendre en charge
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-sos"
              onClick={() => setSosOpen(true)}
              title="Déclencher un signal SOS géolocalisé"
            >
              <AlertTriangle size={16} />
              SOS
            </button>
          </div>
        </header>

        <main className="page-content">
          {cockpit ? (
            <Outlet />
          ) : missionLoading ? (
            <LoadingSpinner label="Synchronisation avec le centre de contrôle…" />
          ) : (
            <MissionUnavailable />
          )}
        </main>
      </div>

      <ConfirmSosModal
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        mission={mission}
        latestPosition={cockpit?.latest_position}
        onTriggered={() => refresh()}
      />
    </div>
  );
}

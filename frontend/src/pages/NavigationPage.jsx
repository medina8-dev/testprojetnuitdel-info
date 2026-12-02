import { useEffect, useState } from "react";
import { Circle, CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip } from "react-leaflet";
import { Compass, MapPin, Navigation as NavIcon, Plus } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, DataSourceBadge, severityToBadgeVariant } from "../components/ui/Badge";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";

const WAYPOINT_COLORS = {
  BASE_CAMP: "#7db89b",
  WAYPOINT: "#e2b04a",
  RESCUE_POINT: "#9b90e0",
  WATER_POINT: "#7cc6d6",
  DANGER_ZONE: "#e46a8a",
};

export function NavigationPage() {
  const { mission, cockpit, refresh } = useMissionData();
  const { isOffline } = useOffline();
  const { notifySuccess, notifyError } = useToast();

  const [waypoints, setWaypoints] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [posForm, setPosForm] = useState({
    latitude: "",
    longitude: "",
    altitude_m: 750,
    speed_kmh: 3.5,
    source: "Balise explorateur",
    is_simulated: false,
  });

  const [wpForm, setWpForm] = useState({
    name: "",
    waypoint_type: "WAYPOINT",
    latitude: 31.158,
    longitude: -3.99,
    radius_meters: 150,
    severity: "INFO",
    description: "",
  });

  const loadData = async () => {
    if (!mission?.id) {
      setLoading(false);
      return;
    }
    if (isOffline && cockpit) {
      setWaypoints(cockpit.waypoints || []);
      setPositions(cockpit.latest_position ? [cockpit.latest_position] : []);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [wRes, pRes] = await Promise.all([
        api.get(`/navigation/waypoints/?mission=${mission.id}`),
        api.get(`/navigation/positions/?mission=${mission.id}`),
      ]);
      const posList = pRes.data?.results || pRes.data || [];
      setWaypoints(wRes.data || []);
      setPositions(posList);
      const latest = posList[0];
      setPosForm((f) => ({
        ...f,
        latitude: f.latitude || String(latest?.latitude ?? mission.base_latitude),
        longitude: f.longitude || String(latest?.longitude ?? mission.base_longitude),
      }));
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de chargement de la navigation."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [mission?.id, isOffline]);

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) {
      notifyError("Géolocalisation navigateur non supportée.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosForm((f) => ({
          ...f,
          latitude: pos.coords.latitude.toFixed(5),
          longitude: pos.coords.longitude.toFixed(5),
          source: "GPS navigateur",
          is_simulated: false,
        }));
        notifySuccess("Position GPS réelle récupérée.");
      },
      () => notifyError("Autorisation GPS refusée ou indisponible.")
    );
  };

  const handleLogPosition = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    setSaving(true);
    try {
      await api.post("/navigation/positions/", {
        mission: mission.id,
        latitude: Number(posForm.latitude),
        longitude: Number(posForm.longitude),
        altitude_m: Number(posForm.altitude_m),
        speed_kmh: Number(posForm.speed_kmh),
        source: posForm.source.trim() || "Balise GPS",
        is_simulated: posForm.is_simulated,
      });
      notifySuccess("Position GPS enregistrée.");
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Coordonnées invalides."));
    } finally {
      setSaving(false);
    }
  };

  const handleAddWaypoint = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    setSaving(true);
    try {
      await api.post("/navigation/waypoints/", {
        ...wpForm,
        mission: mission.id,
        latitude: Number(wpForm.latitude),
        longitude: Number(wpForm.longitude),
        radius_meters: Number(wpForm.radius_meters),
        order_index: waypoints.length,
      });
      notifySuccess("Point cartographique ajouté.");
      setWpForm((w) => ({ ...w, name: "", description: "" }));
      await loadData();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible d'ajouter le point."));
    } finally {
      setSaving(false);
    }
  };

  if (loading && waypoints.length === 0) {
    return <LoadingSpinner label="Chargement de la carte tactique…" />;
  }

  const latestPos = positions[0] || cockpit?.latest_position;
  const centerLat = latestPos?.latitude ?? mission?.base_latitude ?? 31.1492;
  const centerLon = latestPos?.longitude ?? mission?.base_longitude ?? -3.9985;
  const robots = cockpit?.robots || [];

  const routeCoords = waypoints
    .filter((w) => ["BASE_CAMP", "WAYPOINT", "RESCUE_POINT"].includes(w.waypoint_type))
    .map((w) => [w.latitude, w.longitude]);

  const gpsTrail = [...positions]
    .slice(0, 15)
    .reverse()
    .map((p) => [p.latitude, p.longitude]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <Compass size={24} style={{ color: "var(--sable)" }} />
            Navigation &amp; Carte Tactique
          </h1>
          <p className="page-subtitle">
            Camp de base, itinéraire, zones dangereuses, points de secours, GPS explorateur &amp; robots.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Badge variant="ok">Camp de base</Badge>
          <Badge variant="critical">Zone dangereuse</Badge>
          <Badge variant="info">Point de secours</Badge>
          {latestPos && <DataSourceBadge isSimulated={latestPos.is_simulated} />}
        </div>
      </div>

      <div className="card" style={{ padding: 12 }}>
        <div style={{ height: 420, width: "100%" }}>
          <MapContainer center={[centerLat, centerLon]} zoom={14} style={{ height: "100%", width: "100%" }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {routeCoords.length >= 2 && (
              <Polyline positions={routeCoords} pathOptions={{ color: "#e2b04a", dashArray: "6 6", weight: 2.5 }} />
            )}

            {gpsTrail.length >= 2 && (
              <Polyline positions={gpsTrail} pathOptions={{ color: "#7db89b", weight: 3 }} />
            )}

            {waypoints.map((wp) => {
              const color = WAYPOINT_COLORS[wp.waypoint_type] || "#e2b04a";
              return (
                <div key={wp.id}>
                  {wp.waypoint_type === "DANGER_ZONE" && (
                    <Circle
                      center={[wp.latitude, wp.longitude]}
                      radius={wp.radius_meters}
                      pathOptions={{ color: "#e46a8a", fillColor: "#e46a8a", fillOpacity: 0.22 }}
                    />
                  )}
                  <CircleMarker
                    center={[wp.latitude, wp.longitude]}
                    radius={wp.waypoint_type === "BASE_CAMP" ? 10 : 7}
                    pathOptions={{ color, fillColor: color, fillOpacity: 0.85, weight: 2 }}
                  >
                    <Tooltip direction="top" offset={[0, -6]}>
                      {wp.name} ({wp.waypoint_type_display})
                    </Tooltip>
                    <Popup>
                      <strong>{wp.name}</strong>
                      <br />
                      {wp.waypoint_type_display}
                      <br />
                      {wp.description}
                    </Popup>
                  </CircleMarker>
                </div>
              );
            })}

            {latestPos && (
              <CircleMarker
                center={[latestPos.latitude, latestPos.longitude]}
                radius={11}
                pathOptions={{ color: "#ffffff", fillColor: "#e88aa8", fillOpacity: 1, weight: 3 }}
              >
                <Tooltip permanent direction="right" offset={[10, 0]}>
                  Explorateur
                </Tooltip>
                <Popup>
                  <strong>Position explorateur</strong>
                  <br />
                  {latestPos.latitude.toFixed(4)}, {latestPos.longitude.toFixed(4)}
                </Popup>
              </CircleMarker>
            )}

            {robots.map((r) => (
              <CircleMarker
                key={r.id}
                center={[r.latitude, r.longitude]}
                radius={8}
                pathOptions={{ color: "#ffffff", fillColor: "#e0874f", fillOpacity: 0.95, weight: 2 }}
              >
                <Tooltip direction="bottom" offset={[0, 6]}>
                  Robot {r.code} ({r.battery_pct}%)
                </Tooltip>
                <Popup>
                  <strong>{r.code}</strong> — {r.status_display}
                  <br />
                  Batterie : {r.battery_pct}%
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      </div>

      <div className="grid-2">
        <form className="card form-grid" onSubmit={handleLogPosition}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h2 className="card-title">
              <MapPin size={18} />
              Actualiser la position GPS
            </h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleUseBrowserGps}>
              <NavIcon size={14} />
              GPS navigateur
            </button>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label">Latitude</label>
              <input
                type="number"
                step="0.00001"
                className="input"
                value={posForm.latitude}
                onChange={(e) => setPosForm((f) => ({ ...f, latitude: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Longitude</label>
              <input
                type="number"
                step="0.00001"
                className="input"
                value={posForm.longitude}
                onChange={(e) => setPosForm((f) => ({ ...f, longitude: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Altitude (m)</label>
              <input
                type="number"
                className="input"
                value={posForm.altitude_m}
                onChange={(e) => setPosForm((f) => ({ ...f, altitude_m: e.target.value }))}
              />
            </div>
            <div className="form-field">
              <label className="form-label">Vitesse (km/h)</label>
              <input
                type="number"
                step="0.1"
                className="input"
                value={posForm.speed_kmh}
                onChange={(e) => setPosForm((f) => ({ ...f, speed_kmh: e.target.value }))}
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving || isOffline}>
            Enregistrer la position
          </button>
        </form>

        <form className="card form-grid" onSubmit={handleAddWaypoint}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h2 className="card-title">
              <Plus size={18} />
              Ajouter un point / zone dangereuse
            </h2>
          </div>
          <div className="grid-2" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label">Nom</label>
              <input
                className="input"
                value={wpForm.name}
                onChange={(e) => setWpForm((w) => ({ ...w, name: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Type</label>
              <select
                className="select"
                value={wpForm.waypoint_type}
                onChange={(e) => setWpForm((w) => ({ ...w, waypoint_type: e.target.value }))}
              >
                <option value="WAYPOINT">Étape d&apos;itinéraire</option>
                <option value="DANGER_ZONE">Zone dangereuse</option>
                <option value="RESCUE_POINT">Point de secours</option>
                <option value="WATER_POINT">Point d&apos;eau</option>
                <option value="BASE_CAMP">Camp de base</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Latitude</label>
              <input
                type="number"
                step="0.00001"
                className="input"
                value={wpForm.latitude}
                onChange={(e) => setWpForm((w) => ({ ...w, latitude: e.target.value }))}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Longitude</label>
              <input
                type="number"
                step="0.00001"
                className="input"
                value={wpForm.longitude}
                onChange={(e) => setWpForm((w) => ({ ...w, longitude: e.target.value }))}
                required
              />
            </div>
          </div>
          <div className="form-field">
            <label className="form-label">Description</label>
            <input
              className="input"
              value={wpForm.description}
              onChange={(e) => setWpForm((w) => ({ ...w, description: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn btn-sand" disabled={saving || isOffline}>
            Ajouter sur la carte
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Points &amp; zones enregistrés ({waypoints.length})</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Type</th>
                <th>Coordonnées</th>
                <th>Rayon</th>
                <th>Gravité</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {waypoints.map((wp) => (
                <tr key={wp.id}>
                  <td><strong>{wp.name}</strong></td>
                  <td>{wp.waypoint_type_display}</td>
                  <td className="mono">{wp.latitude.toFixed(4)}, {wp.longitude.toFixed(4)}</td>
                  <td className="mono">{wp.radius_meters} m</td>
                  <td>
                    <Badge variant={severityToBadgeVariant(wp.severity)}>{wp.severity_display}</Badge>
                  </td>
                  <td>{wp.description || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

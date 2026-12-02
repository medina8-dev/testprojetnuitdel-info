import { useState } from "react";
import { AlertTriangle, MapPin, Radio } from "lucide-react";
import api, { extractApiError } from "../../services/api";
import { useOffline } from "../../hooks/useOffline";
import { useToast } from "../../hooks/useToast";
import { Modal } from "./Modal";

export function ConfirmSosModal({ open, onClose, mission, latestPosition, onTriggered }) {
  const { notifyError, notifySuccess, notifyWarning } = useToast();
  const { isOffline, enqueueAction } = useOffline();
  const [message, setMessage] = useState(
    "Signal SOS déclenché par l'explorateur — assistance immédiate requise."
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fallbackLat = latestPosition?.latitude ?? mission?.base_latitude ?? 31.1492;
  const fallbackLon = latestPosition?.longitude ?? mission?.base_longitude ?? -3.9985;

  const getBrowserCoords = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({ latitude: fallbackLat, longitude: fallbackLon, gpsSource: "balise mission" });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: Number(pos.coords.latitude.toFixed(5)),
            longitude: Number(pos.coords.longitude.toFixed(5)),
            gpsSource: "GPS navigateur",
          }),
        () =>
          resolve({ latitude: fallbackLat, longitude: fallbackLon, gpsSource: "balise mission" }),
        { timeout: 2500 }
      );
    });

  const handleConfirm = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const coords = await getBrowserCoords();
      const payload = {
        mission: mission?.id,
        latitude: coords.latitude,
        longitude: coords.longitude,
        message: message.trim() || "Signal SOS d'urgence.",
        is_simulated: false,
      };

      if (isOffline) {
        enqueueAction({
          label: "Signal SOS hors connexion",
          method: "post",
          url: "/alerts/items/sos/",
          payload,
        });
        notifyWarning(
          `SOS enregistré en file hors connexion (${coords.latitude}, ${coords.longitude}). Synchronisation dès retour réseau.`,
          "SOS mis en attente"
        );
        onClose?.();
        return;
      }

      await api.post("/alerts/items/sos/", payload);
      notifySuccess(
        `Alerte SOS et incident transmis au centre de contrôle (${coords.gpsSource}).`,
        "SOS TRANSMIS"
      );
      onTriggered?.();
      onClose?.();
    } catch (err) {
      const msg = extractApiError(err, "Échec de l'envoi du signal SOS.");
      setError(msg);
      notifyError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Déclencher une alerte SOS" icon={AlertTriangle}>
      <form className="form-grid" onSubmit={handleConfirm}>
        <div
          style={{
            padding: "12px 14px",
            borderRadius: "var(--radius-sm)",
            background: "var(--rouge-bg)",
            border: "1px solid rgba(214, 69, 107, 0.4)",
            color: "#a52b51",
            fontSize: "0.88rem",
          }}
        >
          Cette action crée immédiatement une alerte <strong>CRITIQUE</strong>, ouvre un incident
          géolocalisé et passe la mission en statut critique auprès du centre de contrôle.
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: "0.85rem",
            color: "var(--sable-100)",
          }}
        >
          <MapPin size={16} style={{ color: "var(--sable)" }} />
          <span>
            Position de repli :{" "}
            <span className="mono">
              {Number(fallbackLat).toFixed(4)}, {Number(fallbackLon).toFixed(4)}
            </span>{" "}
            (géolocalisation navigateur tentée à l'envoi)
          </span>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="sos-message">
            Situation & nature de l'urgence
          </label>
          <textarea
            id="sos-message"
            className="textarea"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </div>

        {error && <div className="form-error">{error}</div>}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={submitting}>
            Annuler
          </button>
          <button type="submit" className="btn btn-danger" disabled={submitting}>
            <Radio size={16} />
            {submitting ? "Transmission SOS…" : "Confirmer le SOS"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

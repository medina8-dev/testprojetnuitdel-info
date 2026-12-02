"""Simulateur de crise : 6 scénarios réalistes et réactions du système."""
from django.utils import timezone

from alerts.models import Alert, Incident
from health.models import HealthMetric
from missions.models import EnvironmentReading, Mission
from navigation.models import PositionLog, Waypoint
from resources.models import Resource, ResourceLog
from robots.models import Robot, RobotTelemetryLog

CRISIS_SCENARIOS = {
    "HEATSTROKE": {
        "code": "HEATSTROKE",
        "label": "Coup de chaleur",
        "severity": Alert.Severity.CRITICAL,
        "category": Alert.Category.CRISIS_SIMULATION,
        "description": "Simulation d'hyperthermie sévère et tachycardie suite à exposition prolongée.",
        "procedure": (
            "1. Arrêt immédiat de toute progression et mise à l'ombre.\n"
            "2. Refroidissement actif (nuque, aisselles) et hydratation fractionnée.\n"
            "3. Alerte centre de contrôle et surveillance continue de la SpO2/FC."
        ),
    },
    "SANDSTORM": {
        "code": "SANDSTORM",
        "label": "Tempête de sable",
        "severity": Alert.Severity.CRITICAL,
        "category": Alert.Category.CRISIS_SIMULATION,
        "description": "Rafales > 70 km/h, visibilité réduite et dérive thermique.",
        "procedure": (
            "1. Repli immédiat vers abri ou point de secours balisé.\n"
            "2. Protéger voies respiratoires et optiques des robots.\n"
            "3. Activer la balise GPS haute fréquence."
        ),
    },
    "SNAKE": {
        "code": "SNAKE",
        "label": "Présence de serpent",
        "severity": Alert.Severity.URGENT,
        "category": Alert.Category.CRISIS_SIMULATION,
        "description": "Détection thermique d'un reptile venimeux sur l'axe de progression.",
        "procedure": (
            "1. Maintenir une distance de sécurité > 4 mètres sans geste brusque.\n"
            "2. Enregistrer la zone dangereuse sur la carte et contourner par le nord.\n"
            "3. Garder le kit médical anti-venin accessible."
        ),
    },
    "CRITICAL_BATTERY": {
        "code": "CRITICAL_BATTERY",
        "label": "Batterie critique",
        "severity": Alert.Severity.CRITICAL,
        "category": Alert.Category.CRISIS_SIMULATION,
        "description": "Chute critique d'énergie sur le pack principal et le robot QrX16.",
        "procedure": (
            "1. Basculer les équipements secondaires en veille.\n"
            "2. Déployer le panneau solaire pliable et limiter la télémétrie vidéo.\n"
            "3. Rapatrier QrX16 vers le camp de base."
        ),
    },
    "WATER_SHORTAGE": {
        "code": "WATER_SHORTAGE",
        "label": "Pénurie d'eau",
        "severity": Alert.Severity.CRITICAL,
        "category": Alert.Category.CRISIS_SIMULATION,
        "description": "Baisse critique de la réserve d'eau potable sous le seuil de sécurité.",
        "procedure": (
            "1. Passer immédiatement en rationnement strict.\n"
            "2. Orienter l'itinéraire vers le point d'eau filtrable le plus proche.\n"
            "3. Demander ravitaillement d'urgence au robot porteur CH2019."
        ),
    },
    "COMM_LOSS": {
        "code": "COMM_LOSS",
        "label": "Perte de communication",
        "severity": Alert.Severity.CRITICAL,
        "category": Alert.Category.CRISIS_SIMULATION,
        "description": "Rupture de liaison radio principale avec CH2019 et le PC distant.",
        "procedure": (
            "1. Basculer sur le mode hors connexion local pour sécuriser les journaux.\n"
            "2. Positionner QrX16 en point haut comme relais radio.\n"
            "3. Suivre la procédure de retour autonome au camp de base si silence > 30 min."
        ),
    },
}


def trigger_crisis_scenario(mission: Mission, scenario_code: str, user) -> dict:
    """Exécute un scénario de crise simulée et retourne alerte + réactions."""
    code = (scenario_code or "").upper()
    spec = CRISIS_SCENARIOS.get(code)
    if spec is None:
        raise ValueError(f"Scénario inconnu : {scenario_code}")

    latest_pos = PositionLog.objects.filter(mission=mission).first()
    lat = latest_pos.latitude if latest_pos else mission.base_latitude
    lon = latest_pos.longitude if latest_pos else mission.base_longitude
    reactions = []

    if code == "HEATSTROKE":
        metric = HealthMetric.objects.create(
            mission=mission,
            user=user,
            heart_rate_bpm=164,
            body_temp_c=39.4,
            spo2_pct=93,
            activity_level=HealthMetric.ActivityLevel.CRITICAL,
            hydration_pct=36,
            fatigue_score=91,
            source="Simulateur de crise (Coup de chaleur)",
            is_simulated=True,
        )
        reactions.append(
            f"Mesure simulée enregistrée : {metric.heart_rate_bpm} bpm, {metric.body_temp_c}°C (anomalie détectée)."
        )

    elif code == "SANDSTORM":
        mission.wind_speed_kmh = 74.0
        mission.humidity_pct = 8.0
        mission.weather_condition = "Tempête de sable simulée — visibilité < 80 m"
        mission.is_weather_simulated = True
        mission.save(update_fields=["wind_speed_kmh", "humidity_pct", "weather_condition", "is_weather_simulated", "updated_at"])
        EnvironmentReading.objects.create(
            mission=mission,
            temperature_c=mission.temperature_c,
            humidity_pct=8.0,
            wind_speed_kmh=74.0,
            uv_index=6.5,
            pressure_hpa=1003.0,
            source="Simulateur de crise (Tempête de sable)",
            is_simulated=True,
        )
        reactions.append("Météo mission mise à jour : rafales 74 km/h (SIMULÉ).")

    elif code == "SNAKE":
        wp = Waypoint.objects.create(
            mission=mission,
            name="Alerte Serpent (Simulée)",
            waypoint_type=Waypoint.WaypointType.DANGER_ZONE,
            latitude=round(lat + 0.0012, 5),
            longitude=round(lon + 0.0011, 5),
            radius_meters=120,
            severity=Waypoint.Severity.CRITICAL,
            description="Zone créée par simulation : présence de serpent signalée.",
            order_index=99,
        )
        reactions.append(f"Zone dangereuse ajoutée sur la carte : {wp.name}.")

    elif code == "CRITICAL_BATTERY":
        energy = Resource.objects.filter(mission=mission, category=Resource.Category.ENERGY).first()
        if energy:
            energy.current_amount = max(0.4, round(energy.critical_threshold * 0.7, 2))
            energy.is_simulated = True
            energy.save()
            ResourceLog.objects.create(
                resource=energy,
                delta_amount=-1.5,
                resulting_amount=energy.current_amount,
                reason="Simulation batterie critique",
                recorded_by=user,
            )
            reactions.append(f"Énergie abaissée à {energy.current_amount} {energy.unit} (SIMULÉ).")
        qrx = Robot.objects.filter(mission=mission, code="QrX16").first()
        if qrx:
            qrx.battery_pct = 11
            qrx.status = Robot.Status.WARNING
            qrx.sensor_alerts = ["Batterie critique simulée (11%)"]
            qrx.save()
            reactions.append("Robot QrX16 passé en alerte batterie (11%).")

    elif code == "WATER_SHORTAGE":
        water = Resource.objects.filter(mission=mission, category=Resource.Category.WATER).first()
        if water:
            water.current_amount = max(1.0, round(water.critical_threshold * 0.65, 2))
            water.is_simulated = True
            water.save()
            ResourceLog.objects.create(
                resource=water,
                delta_amount=-4.0,
                resulting_amount=water.current_amount,
                reason="Simulation pénurie d'eau",
                recorded_by=user,
            )
            reactions.append(f"Réserve d'eau abaissée à {water.current_amount} {water.unit} (SIMULÉ).")

    elif code == "COMM_LOSS":
        ch = Robot.objects.filter(mission=mission, code="CH2019").first()
        if ch:
            ch.status = Robot.Status.OFFLINE
            ch.signal_strength_pct = 0
            ch.sensor_alerts = ["Perte de lien radio simulée"]
            ch.save()
            RobotTelemetryLog.objects.create(
                robot=ch,
                battery_pct=ch.battery_pct,
                signal_strength_pct=0,
                latitude=ch.latitude,
                longitude=ch.longitude,
                status=Robot.Status.OFFLINE,
                temperature_c=ch.temperature_c,
                sensor_payload={"simulated_comm_loss": True},
                is_simulated=True,
            )
            reactions.append("Robot CH2019 basculé hors ligne (signal 0% — SIMULÉ).")

    alert = Alert.objects.create(
        mission=mission,
        created_by=user,
        title=f"[SIMULATION] {spec['label']}",
        message=spec["description"],
        severity=spec["severity"],
        category=Alert.Category.CRISIS_SIMULATION,
        latitude=lat,
        longitude=lon,
        response_procedure=spec["procedure"],
        is_simulated=True,
        crisis_code=code,
    )

    Incident.objects.create(
        mission=mission,
        alert=alert,
        reporter=user,
        title=f"[SIMULATION] {spec['label']}",
        description=spec["description"],
        severity=spec["severity"],
        location_label=f"GPS {lat:.4f}, {lon:.4f}",
        latitude=lat,
        longitude=lon,
        action_taken="Protocole de crise affiché automatiquement.",
        is_simulated=True,
    )

    if spec["severity"] == Alert.Severity.CRITICAL:
        mission.status = Mission.Status.CRITICAL
        mission.save(update_fields=["status", "updated_at"])
        reactions.append("Statut de mission passé à ALERTE CRITIQUE.")

    return {
        "scenario": spec,
        "alert_id": alert.id,
        "reactions": reactions,
        "triggered_at": timezone.now().isoformat(),
    }


def reset_simulated_crises(mission: Mission) -> dict:
    """Clôture les alertes simulées de crise et restaure un état nominal de démonstration."""
    resolved_count = Alert.objects.filter(
        mission=mission,
        category=Alert.Category.CRISIS_SIMULATION,
        status__in=[Alert.Status.ACTIVE, Alert.Status.ACKNOWLEDGED],
    ).update(status=Alert.Status.RESOLVED, resolved_at=timezone.now())

    mission.status = Mission.Status.ACTIVE
    mission.wind_speed_kmh = 24.0
    mission.humidity_pct = 14.0
    mission.weather_condition = "Ensoleillé — rafales sèches modérées"
    mission.save(update_fields=["status", "wind_speed_kmh", "humidity_pct", "weather_condition", "updated_at"])

    qrx = Robot.objects.filter(mission=mission, code="QrX16").first()
    if qrx:
        qrx.battery_pct = max(qrx.battery_pct, 82)
        qrx.status = Robot.Status.ONLINE
        qrx.sensor_alerts = []
        qrx.save()

    ch = Robot.objects.filter(mission=mission, code="CH2019").first()
    if ch:
        ch.status = Robot.Status.WARNING
        ch.signal_strength_pct = 78
        ch.sensor_alerts = ["Température moteur élevée (46.8°C)"]
        ch.save()

    return {"resolved_alerts": resolved_count, "mission_status": mission.status}

"""Assistant EXPLORE AI et prévision intelligente des ressources."""
from django.utils import timezone

from alerts.models import Alert, Incident
from equipment.models import EquipmentItem, SortieCheck
from health.models import HealthMetric
from navigation.models import PositionLog, Waypoint
from resources.models import Resource
from robots.models import Robot
from tasks.models import Task


def compute_resource_forecasts(mission, latest_health=None) -> list[dict]:
    """Calcule l'autonomie ajustée selon la chaleur et l'activité sans inventer de données."""
    resources = Resource.objects.filter(mission=mission)
    temp = mission.temperature_c
    wind = mission.wind_speed_kmh
    activity = latest_health.activity_level if latest_health else "MODERATE"

    forecasts = []
    for res in resources:
        multiplier = 1.0
        factors = []
        if res.category == Resource.Category.WATER:
            if temp >= 42:
                multiplier += 0.4
                factors.append("chaleur extrême (+40%)")
            elif temp >= 37:
                multiplier += 0.2
                factors.append("forte chaleur (+20%)")
            if activity in ("INTENSE", "CRITICAL"):
                multiplier += 0.25
                factors.append("effort intense (+25%)")
        elif res.category == Resource.Category.ENERGY:
            if wind >= 40:
                multiplier += 0.2
                factors.append("vent fort / relais radio (+20%)")
            if temp >= 42:
                multiplier += 0.15
                factors.append("refroidissement (+15%)")

        base_hours = res.estimated_hours_remaining
        adjusted_rate = round(res.hourly_burn_rate * multiplier, 3)
        adjusted_hours = (
            round(res.current_amount / adjusted_rate, 1) if adjusted_rate > 0 else None
        )
        anticipation = "NOMINAL"
        if res.status == "CRITICAL" or (adjusted_hours is not None and adjusted_hours <= 8):
            anticipation = "CRITIQUE"
        elif res.status == "WARNING" or (adjusted_hours is not None and adjusted_hours <= 18):
            anticipation = "VIGILANCE"

        forecasts.append(
            {
                "resource_id": res.id,
                "name": res.name,
                "category": res.category,
                "unit": res.unit,
                "current_amount": res.current_amount,
                "max_capacity": res.max_capacity,
                "base_hours_remaining": base_hours,
                "adjusted_burn_rate": adjusted_rate,
                "adjusted_hours_remaining": adjusted_hours,
                "factors": factors,
                "anticipation": anticipation,
                "is_simulated": res.is_simulated,
            }
        )
    return forecasts


def answer_explore_ai(mission, question: str) -> dict:
    """Répond aux questions de l'explorateur à partir des données réelles en base."""
    q = (question or "").strip().lower()
    now = timezone.now()

    latest_health = HealthMetric.objects.filter(mission=mission).first()
    health_anomalies = HealthMetric.objects.filter(mission=mission, is_anomaly=True).count()
    resources = list(Resource.objects.filter(mission=mission))
    forecasts = compute_resource_forecasts(mission, latest_health)
    tasks = list(Task.objects.filter(mission=mission))
    overdue_tasks = [t for t in tasks if t.is_overdue]
    open_tasks = [t for t in tasks if t.status != Task.Status.DONE]
    active_alerts = list(
        Alert.objects.filter(
            mission=mission, status__in=[Alert.Status.ACTIVE, Alert.Status.ACKNOWLEDGED]
        )
    )
    open_incidents = Incident.objects.filter(mission=mission).exclude(status=Incident.Status.CLOSED).count()
    robots = list(Robot.objects.filter(mission=mission))
    latest_pos = PositionLog.objects.filter(mission=mission).first()
    danger_zones = Waypoint.objects.filter(
        mission=mission, waypoint_type=Waypoint.WaypointType.DANGER_ZONE, is_active=True
    ).count()
    latest_sortie = SortieCheck.objects.filter(mission=mission).first()
    faulty_eq = EquipmentItem.objects.filter(
        mission=mission, status__in=[EquipmentItem.Status.FAULTY, EquipmentItem.Status.DEGRADED]
    ).count()

    sources = []
    blocks = []

    asks_health = any(
        k in q
        for k in ("santé", "sante", "coeur", "cœur", "cardiaque", "température", "temperature", "hydrat", "fatigue", "anomal")
    )
    asks_resources = any(
        k in q
        for k in ("eau", "nourriture", "ration", "ressource", "autonomie", "batterie", "énergie", "energie", "stock")
    )
    asks_tasks = any(
        k in q for k in ("tâche", "tache", "check", "retard", "faire", "priorit")
    )
    asks_alerts = any(
        k in q for k in ("alerte", "urgence", "sos", "incident", "danger", "sécurité", "securite")
    )
    asks_robots = any(
        k in q for k in ("robot", "qrx16", "ch2019", "drone", "éclaireur")
    )
    asks_sortie = any(
        k in q for k in ("sortie", "départ", "depart", "prêt", "pret", "équipement", "equipement", "matériel", "materiel")
    )
    asks_nav = any(
        k in q for k in ("gps", "position", "carte", "itinéraire", "itineraire", "météo", "meteo", "vent", "camp")
    )

    general_overview = not any(
        [asks_health, asks_resources, asks_tasks, asks_alerts, asks_robots, asks_sortie, asks_nav]
    )

    if asks_health or general_overview:
        sources.append("Module Santé (HealthMetric)")
        if latest_health:
            sim_tag = " [donnée simulée]" if latest_health.is_simulated else " [donnée réelle]"
            anom_text = (
                f"Anomalie active : {latest_health.anomaly_reason}"
                if latest_health.is_anomaly
                else "Constantes dans les seuils configurés"
            )
            blocks.append(
                f"**Santé explorateur**{sim_tag} : FC {latest_health.heart_rate_bpm} bpm, "
                f"température corporelle {latest_health.body_temp_c:.1f}°C, SpO2 {latest_health.spo2_pct}%, "
                f"hydratation {latest_health.hydration_pct}%. {anom_text} "
                f"({health_anomalies} anomalie(s) enregistrée(s) au total)."
            )
        else:
            blocks.append("**Santé explorateur** : aucune mesure enregistrée pour cette mission.")

    if asks_resources or general_overview:
        sources.append("Module Ressources & Prévision")
        if forecasts:
            lines = []
            for f in forecasts:
                auto_txt = (
                    f"autonomie ajustée ~{f['adjusted_hours_remaining']}h"
                    if f["adjusted_hours_remaining"] is not None
                    else "sans consommation horaire"
                )
                lines.append(
                    f"• {f['name']} : {f['current_amount']}/{f['max_capacity']} {f['unit']} "
                    f"({auto_txt} — état {f['anticipation']})"
                )
            blocks.append("**Ressources & Autonomie** :\n" + "\n".join(lines))
        else:
            blocks.append("**Ressources** : aucune ressource enregistrée.")

    if asks_tasks or general_overview:
        sources.append("Module Check-list (Task)")
        overdue_titles = ", ".join(t.title for t in overdue_tasks[:3])
        blocks.append(
            f"**Check-list** : {len(open_tasks)} tâche(s) ouverte(s) sur {len(tasks)}, "
            f"dont **{len(overdue_tasks)} en retard**"
            + (f" ({overdue_titles})." if overdue_titles else ".")
        )

    if asks_alerts or general_overview:
        sources.append("Module Sécurité (Alert / Incident)")
        if active_alerts:
            top_alerts = " ; ".join(
                f"[{a.get_severity_display()}] {a.title}" for a in active_alerts[:3]
            )
            blocks.append(
                f"**Alertes actives ({len(active_alerts)})** : {top_alerts}. "
                f"Incidents ouverts : {open_incidents}."
            )
        else:
            blocks.append(
                f"**Sécurité** : aucune alerte active actuellement ({open_incidents} incident(s) ouvert(s))."
            )

    if asks_robots or general_overview:
        sources.append("Module Robots (QrX16 / CH2019)")
        if robots:
            r_lines = [
                f"• {r.code} : {r.get_status_display()}, batterie {r.battery_pct}%, signal {r.signal_strength_pct}%"
                + (f", alertes : {', '.join(r.sensor_alerts)}" if r.sensor_alerts else "")
                for r in robots
            ]
            blocks.append("**Flotte Robots** :\n" + "\n".join(r_lines))
        else:
            blocks.append("**Flotte Robots** : aucun robot rattaché.")

    if asks_sortie:
        sources.append("Module Préparation Sorties")
        if latest_sortie:
            blocks.append(
                f"**Dernier contrôle sortie ({latest_sortie.title})** : score {latest_sortie.operational_score}% "
                f"— statut {latest_sortie.get_readiness_status_display()}, "
                f"{'validé' if latest_sortie.validated_for_departure else 'non validé'} pour départ. "
                f"Équipements dégradés/en panne : {faulty_eq}."
            )
        else:
            blocks.append(
                f"**Préparation sortie** : aucune évaluation enregistrée ({faulty_eq} équipement(s) dégradé(s))."
            )

    if asks_nav or general_overview:
        sources.append("Module Mission & Navigation")
        pos_txt = (
            f"({latest_pos.latitude:.4f}, {latest_pos.longitude:.4f})"
            if latest_pos
            else f"Camp de base ({mission.base_latitude:.4f}, {mission.base_longitude:.4f})"
        )
        blocks.append(
            f"**Mission {mission.code} ({mission.get_status_display()})** : "
            f"position {pos_txt}, météo {mission.temperature_c:.1f}°C / {mission.humidity_pct:.0f}% HR / "
            f"vent {mission.wind_speed_kmh:.0f} km/h"
            f"{' [simulée]' if mission.is_weather_simulated else ''}. "
            f"Zones dangereuses actives : {danger_zones}."
        )

    return {
        "mission_code": mission.code,
        "generated_at": now.isoformat(),
        "question": question,
        "answer": "\n\n".join(blocks),
        "sources": sources,
        "suggestions": [
            "Quel est mon niveau d'eau et mon autonomie estimée ?",
            "Y a-t-il des alertes actives ou anomalies de santé ?",
            "Quel est l'état des robots QrX16 et CH2019 ?",
            "Quelles tâches sont en retard et suis-je prêt pour une sortie ?",
        ],
    }

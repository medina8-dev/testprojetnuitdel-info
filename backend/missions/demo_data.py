"""Jeu de données de démonstration (idempotent) pour Explorer Assist.

Utilisé par la commande ``seed_explorer_assist``, par l'initialisation
automatique après ``migrate`` et par l'endpoint ``/api/missions/bootstrap/``.
"""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from alerts.models import Alert, Incident
from equipment.models import EquipmentItem, SortieCheck
from health.models import HealthMetric, HealthThreshold
from missions.models import EnvironmentReading, Mission
from navigation.models import PositionLog, Waypoint
from resources.models import Resource, ResourceLog
from robots.models import Robot, RobotTelemetryLog
from tasks.models import Task

User = get_user_model()


@transaction.atomic
def seed_demo_data(log=None) -> bool:
    """Crée les comptes, la mission EXP-ERG-04 et ses données. Retourne True si créé."""
    log = log or (lambda msg: None)
    explorer, created_exp = User.objects.get_or_create(
        username="explorer",
        defaults={
            "email": "explorer@explorer-assist.local",
            "first_name": "Amel",
            "last_name": "Bensaid",
            "role": User.Role.EXPLORER,
            "callsign": "NOMAD-01",
            "specialty": "Géologie & survie en milieu aride",
            "emergency_contact": "PC Sahara — Canal VHF 16",
        },
    )
    if created_exp:
        explorer.set_password("Explorer2026!")
        explorer.save()

    control, created_ctrl = User.objects.get_or_create(
        username="control",
        defaults={
            "email": "control@explorer-assist.local",
            "first_name": "Karim",
            "last_name": "Mansouri",
            "role": User.Role.CONTROL_CENTER,
            "callsign": "ALPHA-BASE",
            "specialty": "Supervision & télémétrie mission",
            "emergency_contact": "Salle de commandement centrale",
            "is_staff": True,
        },
    )
    if created_ctrl:
        control.set_password("Control2026!")
        control.save()

    mission, created_mission = Mission.objects.get_or_create(
        code="EXP-ERG-04",
        defaults={
            "title": "Traversée Erg Chebbi — Secteur Nord",
            "location_name": "Merzouga / Erg Chebbi",
            "environment_type": "Désert sableux & regs rocheux",
            "status": Mission.Status.ACTIVE,
            "explorer": explorer,
            "base_latitude": 31.1492,
            "base_longitude": -3.9985,
            "temperature_c": 39.4,
            "humidity_pct": 14.0,
            "wind_speed_kmh": 24.0,
            "weather_condition": "Ensoleillé — rafales sèches modérées",
            "is_weather_simulated": True,
            "notes": "Mission de cartographie minéralogique et validation des robots éclaireurs.",
            "target_end_at": timezone.now() + timedelta(days=3),
        },
    )

    if not created_mission:
        log("Données déjà présentes : mission EXP-ERG-04 conservée.")
        return False

    now = timezone.now()

    # Relevés environnementaux simulés
    env_samples = [
        (31.2, 22.0, 12.0, 5.0, 1015.0),
        (34.8, 19.0, 16.0, 7.2, 1014.0),
        (37.6, 16.0, 20.0, 9.1, 1013.0),
        (39.4, 14.0, 24.0, 9.8, 1012.0),
    ]
    for idx, (temp, hum, wind, uv, pres) in enumerate(env_samples):
        reading = EnvironmentReading.objects.create(
            mission=mission,
            temperature_c=temp,
            humidity_pct=hum,
            wind_speed_kmh=wind,
            uv_index=uv,
            pressure_hpa=pres,
            source="Station météo simulée",
            is_simulated=True,
        )
        EnvironmentReading.objects.filter(pk=reading.pk).update(
            recorded_at=now - timedelta(hours=3 - idx)
        )

    # Seuils & historique santé
    HealthThreshold.objects.create(
        mission=mission,
        min_heart_rate=50,
        max_heart_rate=145,
        min_body_temp_c=35.8,
        max_body_temp_c=38.2,
        min_spo2_pct=92,
        min_hydration_pct=45,
    )

    health_samples = [
        (72, 36.7, 98, HealthMetric.ActivityLevel.REST, 86, 15, "Capteur biométrique simulé", True),
        (94, 37.0, 97, HealthMetric.ActivityLevel.MODERATE, 79, 24, "Capteur biométrique simulé", True),
        (118, 37.4, 96, HealthMetric.ActivityLevel.INTENSE, 70, 38, "Capteur biométrique simulé", True),
        (102, 37.2, 97, HealthMetric.ActivityLevel.MODERATE, 66, 32, "Capteur biométrique simulé", True),
    ]
    for idx, (hr, temp, spo2, act, hyd, fat, src, sim) in enumerate(health_samples):
        m = HealthMetric.objects.create(
            mission=mission,
            user=explorer,
            heart_rate_bpm=hr,
            body_temp_c=temp,
            spo2_pct=spo2,
            activity_level=act,
            hydration_pct=hyd,
            fatigue_score=fat,
            source=src,
            is_simulated=sim,
        )
        HealthMetric.objects.filter(pk=m.pk).update(
            recorded_at=now - timedelta(hours=3 - idx)
        )

    # Ressources vitales
    resources_data = [
        (Resource.Category.WATER, "Eau potable principale", "L", 14.5, 24.0, 8.0, 4.0, 0.45, False),
        (Resource.Category.FOOD, "Rations lyophilisées", "rations", 18.0, 24.0, 6.0, 3.0, 0.25, False),
        (Resource.Category.ENERGY, "Pack batterie principal", "kWh", 4.6, 8.0, 2.4, 1.2, 0.22, True),
        (Resource.Category.MEDICAL, "Trousse traumatologie", "unités", 10.0, 12.0, 4.0, 2.0, 0.0, False),
    ]
    for cat, name, unit, curr, cap, warn, crit, burn, sim in resources_data:
        res = Resource.objects.create(
            mission=mission,
            category=cat,
            name=name,
            unit=unit,
            current_amount=curr,
            max_capacity=cap,
            warning_threshold=warn,
            critical_threshold=crit,
            hourly_burn_rate=burn,
            is_simulated=sim,
        )
        ResourceLog.objects.create(
            resource=res,
            delta_amount=curr,
            resulting_amount=curr,
            reason="Dotation initiale de mission",
            recorded_by=control,
        )

    # Équipements et préparation de sortie
    equipment_data = [
        ("Radio satellite Iridium", EquipmentItem.Category.COMM, "IR-9940", 88, EquipmentItem.Status.OPERATIONAL, 0.6),
        ("Balise GPS multi-bande", EquipmentItem.Category.NAV, "GP-4412", 79, EquipmentItem.Status.OPERATIONAL, 0.35),
        ("Panneau solaire pliable 120W", EquipmentItem.Category.POWER, "SP-120W", None, EquipmentItem.Status.OPERATIONAL, 2.8),
        ("Kit filtration d'urgence", EquipmentItem.Category.SURVIVAL, "WF-208", None, EquipmentItem.Status.OPERATIONAL, 0.9),
        ("Détecteur thermique faune", EquipmentItem.Category.SENSOR, "TH-310", 42, EquipmentItem.Status.DEGRADED, 0.45),
    ]
    for name, cat, serial, bat, st, w in equipment_data:
        EquipmentItem.objects.create(
            mission=mission,
            name=name,
            category=cat,
            serial_number=serial,
            battery_pct=bat,
            status=st,
            weight_kg=w,
        )

    SortieCheck.objects.create(
        mission=mission,
        inspector=explorer,
        title="Reconnaissance Crête Nord",
        destination="Point d'observation Erg-N3",
        planned_departure=now + timedelta(hours=2),
        equipment_ok=True,
        battery_ok=True,
        reserves_ok=True,
        weather_ok=True,
        validated_for_departure=True,
        notes="Vérification complète validée avant départ matinal.",
    )

    # Check-list des tâches (dont une en retard pour démontrer la détection)
    tasks_data = [
        ("Calibrer le détecteur thermique TH-310", Task.Category.MAINTENANCE, Task.Priority.HIGH, Task.Status.TODO, now - timedelta(hours=2)),
        ("Relever les échantillons sédimentaires WP-2", Task.Category.SCIENCE, Task.Priority.MEDIUM, Task.Status.IN_PROGRESS, now + timedelta(hours=4)),
        ("Contrôler le niveau d'eau avant crépuscule", Task.Category.SAFETY, Task.Priority.CRITICAL, Task.Status.TODO, now + timedelta(hours=3)),
        ("Synchroniser la télémétrie QrX16 et CH2019", Task.Category.PREPARATION, Task.Priority.MEDIUM, Task.Status.DONE, now - timedelta(hours=5)),
    ]
    for title, cat, prio, st, due in tasks_data:
        Task.objects.create(
            mission=mission,
            assigned_to=explorer,
            title=title,
            category=cat,
            priority=prio,
            status=st,
            due_at=due,
        )

    # Waypoints & trace GPS
    waypoints_data = [
        ("Camp de base Alpha", Waypoint.WaypointType.BASE_CAMP, 31.1492, -3.9985, 120, Waypoint.Severity.INFO, 0, "Base principale avec abri thermique et réserve eau."),
        ("Dune de passage WP-1", Waypoint.WaypointType.WAYPOINT, 31.1558, -3.9912, 80, Waypoint.Severity.INFO, 1, "Crête orientée nord-est."),
        ("Zone faune venimeuse (vipères)", Waypoint.WaypointType.DANGER_ZONE, 31.1610, -3.9845, 220, Waypoint.Severity.CRITICAL, 2, "Rochers chauds — forte probabilité de présence de serpents."),
        ("Point de secours Balise R-02", Waypoint.WaypointType.RESCUE_POINT, 31.1665, -3.9960, 100, Waypoint.Severity.INFO, 3, "Point d'extraction héliporté / véhicule 4x4."),
        ("Oued souterrain WP-Eau", Waypoint.WaypointType.WATER_POINT, 31.1445, -3.9880, 90, Waypoint.Severity.INFO, 4, "Source filtrable identifiée."),
    ]
    for name, wtype, lat, lon, rad, sev, idx, desc in waypoints_data:
        Waypoint.objects.create(
            mission=mission,
            name=name,
            waypoint_type=wtype,
            latitude=lat,
            longitude=lon,
            radius_meters=rad,
            severity=sev,
            order_index=idx,
            description=desc,
        )

    pos_samples = [
        (31.1492, -3.9985, 720, 45, 0.0),
        (31.1525, -3.9948, 738, 48, 3.6),
        (31.1558, -3.9912, 754, 35, 3.2),
    ]
    for idx, (lat, lon, alt, hdg, spd) in enumerate(pos_samples):
        p = PositionLog.objects.create(
            mission=mission,
            user=explorer,
            latitude=lat,
            longitude=lon,
            altitude_m=alt,
            heading_deg=hdg,
            speed_kmh=spd,
            accuracy_m=3.8,
            source="Balise GPS simulée",
            is_simulated=True,
        )
        PositionLog.objects.filter(pk=p.pk).update(
            recorded_at=now - timedelta(minutes=45 - idx * 20)
        )

    # Robots QrX16 et CH2019
    qrx = Robot.objects.create(
        mission=mission,
        code="QrX16",
        name="Éclaireur Quadrupède QrX16",
        role_description="Reconnaissance terrain, détection thermique et relais radio.",
        status=Robot.Status.ONLINE,
        battery_pct=82,
        signal_strength_pct=94,
        latitude=31.1574,
        longitude=-3.9896,
        temperature_c=42.1,
        last_communication_at=now - timedelta(minutes=2),
        sensor_alerts=[],
        is_simulated=True,
    )
    RobotTelemetryLog.objects.create(
        robot=qrx,
        battery_pct=82,
        signal_strength_pct=94,
        latitude=31.1574,
        longitude=-3.9896,
        status=qrx.status,
        temperature_c=42.1,
        sensor_payload={"lidar": "OK", "thermal": "OK"},
        is_simulated=True,
    )

    ch2019 = Robot.objects.create(
        mission=mission,
        code="CH2019",
        name="Porteur Logistique CH2019",
        role_description="Transport d'eau, batteries auxiliaires et matériel médical.",
        status=Robot.Status.WARNING,
        battery_pct=46,
        signal_strength_pct=78,
        latitude=31.1538,
        longitude=-3.9929,
        temperature_c=46.8,
        last_communication_at=now - timedelta(minutes=5),
        sensor_alerts=["Température moteur élevée (46.8°C)"],
        is_simulated=True,
    )
    RobotTelemetryLog.objects.create(
        robot=ch2019,
        battery_pct=46,
        signal_strength_pct=78,
        latitude=31.1538,
        longitude=-3.9929,
        status=ch2019.status,
        temperature_c=46.8,
        sensor_payload={"payload_kg": 18.5, "motor_temp": 46.8},
        is_simulated=True,
    )

    drone = Robot.objects.create(
        mission=mission,
        code="DR-05",
        name="Drone de Reconnaissance DR-05",
        role_description="Survol aérien, cartographie des dunes et repérage des itinéraires.",
        status=Robot.Status.STANDBY,
        battery_pct=91,
        signal_strength_pct=88,
        latitude=31.1512,
        longitude=-3.9962,
        temperature_c=37.5,
        last_communication_at=now - timedelta(minutes=9),
        sensor_alerts=[],
        is_simulated=True,
    )
    RobotTelemetryLog.objects.create(
        robot=drone,
        battery_pct=91,
        signal_strength_pct=88,
        latitude=31.1512,
        longitude=-3.9962,
        status=drone.status,
        temperature_c=37.5,
        sensor_payload={"camera": "OK", "altitude_m": 0},
        is_simulated=True,
    )

    # Alertes & incident initial
    alert_weather = Alert.objects.create(
        mission=mission,
        created_by=control,
        title="Indice UV très élevé — secteur Erg Chebbi",
        message="Indice UV mesuré à 9.8. Limiter l'exposition directe entre 12h et 16h.",
        severity=Alert.Severity.INFO,
        category=Alert.Category.WEATHER,
        latitude=31.1558,
        longitude=-3.9912,
        response_procedure="Porter lunettes anti-UV, couvre-chef ventilé et hydrater toutes les 20 min.",
        is_simulated=True,
    )

    Alert.objects.create(
        mission=mission,
        created_by=control,
        title="Surchauffe moteur CH2019",
        message="Le robot porteur CH2019 signale 46.8°C sur son groupe motopropulseur.",
        severity=Alert.Severity.URGENT,
        category=Alert.Category.ROBOT,
        latitude=31.1538,
        longitude=-3.9929,
        response_procedure="Réduire la vitesse de croisière de CH2019 et planifier une pause à l'ombre.",
        is_simulated=True,
    )

    Incident.objects.create(
        mission=mission,
        alert=alert_weather,
        reporter=explorer,
        title="Vent de sable soudain sur crête WP-1",
        description="Visibilité réduite à 150 m pendant 18 minutes lors du passage de crête.",
        severity=Alert.Severity.URGENT,
        location_label="Crête WP-1 (31.1558, -3.9912)",
        latitude=31.1558,
        longitude=-3.9912,
        action_taken="Arrêt abrité derrière la dune et vérification étanchéité optiques.",
        status=Incident.Status.CLOSED,
        is_simulated=True,
    )

    log("Base Explorer Assist initialisée (comptes : explorer / Explorer2026! et control / Control2026!).")
    return True

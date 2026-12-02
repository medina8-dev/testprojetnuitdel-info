"""Tests d'intégration de l'API Explorer Assist (Phase 2)."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from alerts.models import Alert, Incident
from equipment.models import SortieCheck
from missions.models import Mission
from resources.models import Resource
from tasks.models import Task

User = get_user_model()


class ExplorerAssistApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_explorer_assist")

    def _auth_as(self, username, password):
        res = self.client.post(
            "/api/auth/token/",
            {"username": username, "password": password},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data

    def test_ping_public(self):
        res = self.client.get("/api/ping/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], "ok")

    def test_cockpit_requires_authentication(self):
        res = self.client.get("/api/missions/cockpit/")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_role_permissions_on_mission_creation(self):
        self._auth_as("explorer", "Explorer2026!")
        payload = {
            "code": "EXP-TEST-01",
            "title": "Test Permission",
            "location_name": "Erg Test",
        }
        res = self.client.post("/api/missions/list/", payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        self._auth_as("control", "Control2026!")
        res_ctrl = self.client.post("/api/missions/list/", payload, format="json")
        self.assertEqual(res_ctrl.status_code, status.HTTP_201_CREATED)

    def test_cockpit_aggregation_and_robots(self):
        self._auth_as("explorer", "Explorer2026!")
        res = self.client.get("/api/missions/cockpit/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["mission"]["code"], "EXP-ERG-04")
        robot_codes = {r["code"] for r in res.data["robots"]}
        self.assertEqual(robot_codes, {"QrX16", "CH2019", "DR-05"})
        self.assertGreaterEqual(res.data["tasks_summary"]["overdue"], 1)

    def test_health_anomaly_creates_alert(self):
        self._auth_as("explorer", "Explorer2026!")
        mission = Mission.objects.get(code="EXP-ERG-04")
        before = Alert.objects.filter(category=Alert.Category.HEALTH).count()
        res = self.client.post(
            "/api/health/metrics/",
            {
                "mission": mission.id,
                "heart_rate_bpm": 172,
                "body_temp_c": 39.3,
                "spo2_pct": 94,
                "activity_level": "CRITICAL",
                "hydration_pct": 38,
                "fatigue_score": 88,
                "source": "Test unitaire",
                "is_simulated": True,
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data["is_anomaly"])
        self.assertEqual(
            Alert.objects.filter(category=Alert.Category.HEALTH).count(),
            before + 1,
        )

    def test_resource_adjust_below_critical_creates_alert(self):
        self._auth_as("explorer", "Explorer2026!")
        water = Resource.objects.filter(category=Resource.Category.WATER).first()
        res = self.client.post(
            f"/api/resources/items/{water.id}/adjust/",
            {"delta": -12.0, "reason": "Fuite gourde test"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], "CRITICAL")
        self.assertTrue(
            Alert.objects.filter(
                category=Alert.Category.RESOURCE,
                status=Alert.Status.ACTIVE,
                title__icontains=water.name,
            ).exists()
        )

    def test_sos_creates_alert_incident_and_marks_mission_critical(self):
        self._auth_as("explorer", "Explorer2026!")
        mission = Mission.objects.get(code="EXP-ERG-04")
        res = self.client.post(
            "/api/alerts/items/sos/",
            {"mission": mission.id, "message": "Chute dans secteur rocheux", "is_simulated": True},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data["alert"]["is_sos"])
        self.assertEqual(Incident.objects.filter(alert_id=res.data["alert"]["id"]).count(), 1)
        mission.refresh_from_db()
        self.assertEqual(mission.status, Mission.Status.CRITICAL)

    def test_sortie_validation_blocks_no_go(self):
        self._auth_as("explorer", "Explorer2026!")
        mission = Mission.objects.get(code="EXP-ERG-04")
        sortie = SortieCheck.objects.create(
            mission=mission,
            title="Sortie risquée",
            destination="Canyon Sud",
            equipment_ok=False,
            battery_ok=False,
            reserves_ok=True,
            weather_ok=False,
        )
        res = self.client.post(f"/api/equipment/sorties/{sortie.id}/validate_departure/")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_overdue_task_detection(self):
        mission = Mission.objects.get(code="EXP-ERG-04")
        task = Task.objects.create(
            mission=mission,
            title="Tâche en retard test",
            due_at=timezone.now() - timedelta(hours=1),
            status=Task.Status.TODO,
        )
        self.assertTrue(task.is_overdue)

    def test_explore_ai_grounded_in_real_data(self):
        self._auth_as("explorer", "Explorer2026!")
        mission = Mission.objects.get(code="EXP-ERG-04")
        res = self.client.post(
            "/api/missions/explore-ai/",
            {"mission": mission.id, "question": "Quel est mon niveau d'eau et l'état des robots ?"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("Eau potable principale", res.data["answer"])
        self.assertIn("QrX16", res.data["answer"])
        self.assertIn("CH2019", res.data["answer"])

    def test_crisis_simulation_and_reset(self):
        self._auth_as("explorer", "Explorer2026!")
        mission = Mission.objects.get(code="EXP-ERG-04")
        res = self.client.post(
            "/api/alerts/items/simulate-crisis/",
            {"mission": mission.id, "scenario": "SANDSTORM"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        mission.refresh_from_db()
        self.assertEqual(mission.status, Mission.Status.CRITICAL)
        self.assertEqual(mission.wind_speed_kmh, 74.0)

        reset_res = self.client.post(
            "/api/alerts/items/reset-simulation/",
            {"mission": mission.id},
            format="json",
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)
        mission.refresh_from_db()
        self.assertEqual(mission.status, Mission.Status.ACTIVE)

    def test_robot_telemetry_update(self):
        self._auth_as("explorer", "Explorer2026!")
        cockpit = self.client.get("/api/missions/cockpit/").data
        qrx = next(r for r in cockpit["robots"] if r["code"] == "QrX16")
        res = self.client.post(
            f"/api/robots/units/{qrx['id']}/telemetry/",
            {"battery_pct": 12, "signal_strength_pct": 85, "is_simulated": True},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], "WARNING")


    def test_robot_telemetry_accepts_string_values_and_rejects_invalid(self):
        self._auth_as("explorer", "Explorer2026!")
        cockpit = self.client.get("/api/missions/cockpit/").data
        robot = cockpit["robots"][0]
        res = self.client.post(
            f"/api/robots/units/{robot['id']}/telemetry/",
            {"battery_pct": "64", "signal_strength_pct": "70"},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["battery_pct"], 64)
        bad = self.client.post(
            f"/api/robots/units/{robot['id']}/telemetry/",
            {"battery_pct": "abc"},
            format="json",
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

    def test_robot_fleet_management(self):
        mission = Mission.objects.get(code="EXP-ERG-04")
        payload = {
            "mission": mission.id,
            "code": "QrX17",
            "name": "Éclaireur QrX17",
            "role_description": "Renfort reconnaissance",
            "battery_pct": 100,
            "signal_strength_pct": 90,
            "latitude": 31.15,
            "longitude": -3.99,
        }
        # Explorateur : lecture seule sur la flotte
        self._auth_as("explorer", "Explorer2026!")
        self.assertEqual(self.client.post("/api/robots/units/", payload, format="json").status_code, 403)
        self.assertEqual(self.client.get("/api/robots/units/catalogue/").status_code, 200)

        self._auth_as("control", "Control2026!")
        res = self.client.post("/api/robots/units/", payload, format="json")
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        dup = self.client.post("/api/robots/units/", payload, format="json")
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)
        logs = self.client.get(f"/api/robots/telemetry/?robot={res.data['id']}").data
        self.assertEqual(logs["count"], 1)

        # Une nouvelle mission peut recevoir sa propre flotte QrX16 / CH2019
        other = Mission.objects.create(code="EXP-002", title="Test", location_name="Hoggar")
        deploy = self.client.post("/api/robots/units/deploy-fleet/", {"mission": other.id}, format="json")
        self.assertEqual(deploy.status_code, status.HTTP_201_CREATED)
        self.assertEqual(sorted(r["code"] for r in deploy.data), ["CH2019", "QrX16"])
        again = self.client.post("/api/robots/units/deploy-fleet/", {"mission": other.id}, format="json")
        self.assertEqual(again.status_code, status.HTTP_200_OK)
        self.assertEqual(again.data, [])

        delete = self.client.delete(f"/api/robots/units/{res.data['id']}/")
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)


class EmptyDatabaseBootstrapTests(APITestCase):
    """Base sans données : l'API doit l'indiquer clairement et savoir s'initialiser."""

    def setUp(self):
        User.objects.create_user("nomad", password="Sahara#2026x")
        res = self.client.post(
            "/api/auth/token/", {"username": "nomad", "password": "Sahara#2026x"}, format="json"
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

    def test_cockpit_reports_no_mission_then_bootstrap_creates_demo(self):
        res = self.client.get("/api/missions/cockpit/")
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(res.data["code"], "no_mission")

        boot = self.client.post("/api/missions/bootstrap/")
        self.assertEqual(boot.status_code, status.HTTP_201_CREATED)
        self.assertTrue(boot.data["created"])

        again = self.client.post("/api/missions/bootstrap/")
        self.assertEqual(again.status_code, status.HTTP_200_OK)
        self.assertFalse(again.data["created"])

        cockpit = self.client.get("/api/missions/cockpit/")
        self.assertEqual(cockpit.status_code, status.HTTP_200_OK)
        self.assertEqual(cockpit.data["mission"]["code"], "EXP-ERG-04")

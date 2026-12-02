# Explorer Assist — Centre de Contrôle Scientifique

Application full-stack **React JS + Django REST Framework** conçue pour assister un explorateur en milieu extrême et le relier au centre de contrôle.

## 1. Vérifier l'environnement (PowerShell)
Depuis le dossier `explorer-assist` :

    powershell -ExecutionPolicy Bypass -File .\scripts\check-env.ps1

Python (3.10+), pip, Node.js, npm et Git doivent être `[OK]`.

## 2. Lancer le backend Django
Depuis `explorer-assist\backend` :

    python -m venv venv
    .\venv\Scripts\Activate.ps1
    pip install -r requirements.txt
    python manage.py migrate
    python manage.py runserver

`migrate` crée automatiquement les comptes et la mission de démonstration si la base est vide
(désactivable avec la variable `EXPLORER_ASSIST_AUTO_SEED=0`). La commande
`python manage.py seed_explorer_assist` reste disponible (idempotente).

Raccourci PowerShell (venv + dépendances + migrations + serveur) :

    powershell -ExecutionPolicy Bypass -File .\scripts\start-backend.ps1

Tests automatisés :

    python manage.py test

Endpoint santé public : `http://127.0.0.1:8000/api/ping/` -> `{"status": "ok", ...}`

## 3. Lancer le frontend React (second terminal)
Depuis `explorer-assist\frontend` :

    npm install
    npm run dev

Ouvrir `http://localhost:5173`. Le proxy Vite transfère automatiquement `/api/*` vers `http://127.0.0.1:8000`.

## 4. Comptes de démonstration (`seed_explorer_assist`)
- **Explorateur** (`NOMAD-01`) : `explorer` / `Explorer2026!`
- **Centre de contrôle** (`ALPHA-BASE`) : `control` / `Control2026!`

## 5. Modules & Innovations intégrés
- **Cockpit numérique** : météo, GPS, constantes vitales, réserves, autonomie, robots `QrX16` & `CH2019`, alertes, graphiques Recharts.
- **8 Modules opérationnels** : Santé (seuils configurables + détection auto d'anomalies), Ressources (autonomie prédictive + mouvements), Check-list (priorités & retards), Préparation des sorties (Go/No-Go), Navigation (carte Leaflet interactive), Sécurité (alertes, incidents & SOS géolocalisé), Centre de contrôle, Robots `QrX16` & `CH2019`.
- **EXPLORE AI** : assistant contextuel exploitant exclusivement les données réelles de la mission.
- **Simulateur de crise** : 6 scénarios (coup de chaleur, tempête de sable, serpent, batterie critique, pénurie d'eau, perte de communication) avec réinitialisation rapide pour démonstration.
- **Mode hors connexion** : cache local des données critiques + file d'attente d'actions synchronisée au retour réseau.

## 6. Dépannage
- **Seule la page de connexion fonctionne / les pages restent vides** : la base ne contenait
  aucune mission (seed non exécuté). Désormais l'application affiche un écran
  « Aucune mission en base » avec un bouton **Initialiser la mission de démonstration**
  (`POST /api/missions/bootstrap/`) ; le centre de contrôle peut aussi y créer une mission vierge.
- **« Serveur Django inaccessible »** : le backend n'est pas démarré sur `http://127.0.0.1:8000`.
- **Identifiants invalides avec les comptes de démo** : lancez `python manage.py migrate`
  (ou `seed_explorer_assist`) pour créer `explorer` / `control`.

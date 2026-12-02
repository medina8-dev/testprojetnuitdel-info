# Prépare et lance le backend Django d'Explorer Assist (Windows / PowerShell)
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..\backend")

if (-not (Test-Path ".\venv")) {
  Write-Host "Création de l'environnement virtuel..." -ForegroundColor Cyan
  python -m venv venv
}
& .\venv\Scripts\Activate.ps1
pip install -r requirements.txt --quiet
python manage.py migrate
python manage.py seed_explorer_assist
python manage.py runserver

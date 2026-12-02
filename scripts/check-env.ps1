# PHASE 1 - Vérification de l'environnement (PowerShell)
Write-Host "=== Vérification Explorer Assist ===" -ForegroundColor Cyan
foreach ($cmd in @("python","pip","node","npm","git")) {
  if (Get-Command $cmd -ErrorAction SilentlyContinue) {
    Write-Host ("[OK] {0} : {1}" -f $cmd, (& $cmd --version 2>&1 | Select-Object -First 1)) -ForegroundColor Green
  } else {
    Write-Host "[MANQUANT] $cmd" -ForegroundColor Red
  }
}

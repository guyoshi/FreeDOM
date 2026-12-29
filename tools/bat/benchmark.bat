@echo off
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node 24 ou superior necessario.& exit /b 1)
where python >nul 2>nul || (echo Python 3.12 necessario.& exit /b 1)
if not exist node_modules\phaser call npm ci || exit /b 1
call npm run build || exit /b 1
if not exist .venv-benchmark\Scripts\python.exe python -m venv .venv-benchmark || exit /b 1
.venv-benchmark\Scripts\python.exe -m pip install -r requirements-benchmark.txt || exit /b 1
.venv-benchmark\Scripts\python.exe -m playwright install chromium || exit /b 1
.venv-benchmark\Scripts\python.exe tools\benchmark-browser.py --out freedom-benchmark.json || (echo O benchmark falhou.& pause & exit /b 1)
.venv-benchmark\Scripts\python.exe tools\player-smoke.py --gpu || (echo O teste do player falhou.& pause & exit /b 1)
echo Relatorio salvo em freedom-benchmark.json
pause

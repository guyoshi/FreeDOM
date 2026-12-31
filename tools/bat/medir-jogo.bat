@echo off
setlocal
cd /d "%~dp0..\.."
where node >nul 2>nul || (echo Node 24 ou superior necessario.& exit /b 1)
where python >nul 2>nul || (echo Python 3.12 necessario.& exit /b 1)
if not exist node_modules\vite call npm ci || exit /b 1
if not exist .venv-benchmark\Scripts\python.exe python -m venv .venv-benchmark || exit /b 1
.venv-benchmark\Scripts\python.exe -m pip install -q -r requirements-benchmark.txt || exit /b 1
.venv-benchmark\Scripts\python.exe -m playwright install chromium || exit /b 1
set PROJECT=%~1
if "%PROJECT%"=="" (echo Informe o projeto: tools\bat\medir-jogo.bat Projects\seu-jogo\seu-jogo.freedom.json& pause & exit /b 1)
echo Medindo %PROJECT% no jogo real (uma janela abre e fecha sozinha)...
.venv-benchmark\Scripts\python.exe tools\play-bench.py --project %PROJECT% --gpu --seconds 20 --out play-benchmark.json || (echo A medicao falhou.& pause & exit /b 1)
echo Relatorio salvo em play-benchmark.json
pause

@echo off
cd /d "%~dp0..\.."
where py >nul 2>nul || (echo Instale Python 3.12 de python.org primeiro. & pause & exit /b 1)
if not exist ".venv\Scripts\python.exe" py -3.12 -m venv .venv
if errorlevel 1 (pause & exit /b 1)
".venv\Scripts\python.exe" -m pip install -r requirements-sprites.txt
if errorlevel 1 (pause & exit /b 1)
".venv\Scripts\python.exe" -m unittest discover -s tests -p test_sprites.py
pause

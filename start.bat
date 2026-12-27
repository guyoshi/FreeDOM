@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale Node.js 24 LTS primeiro. & pause & exit /b 1)
if not exist ".local" mkdir ".local"
if not exist "node_modules\phaser" goto install
if not exist "node_modules\zod" goto install
fc /b package-lock.json ".local\installed-lock.json" >nul 2>nul
if errorlevel 1 goto install
goto run
:install
call npm ci
if errorlevel 1 (pause & exit /b 1)
copy /y package-lock.json ".local\installed-lock.json" >nul
:run
call npm run dev
pause

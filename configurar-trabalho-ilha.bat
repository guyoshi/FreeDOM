@echo off
setlocal
cd /d "%~dp0"
echo Feche o Studio do FreeDOM antes de configurar mineração e plantação, para evitar conflito com o autosave.
echo.
set "PROJETO=%~1"
if not defined PROJETO (
  for /f "usebackq delims=" %%F in (`powershell -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $d=New-Object Windows.Forms.OpenFileDialog; $d.Filter='Projeto FreeDOM (*.freedom.json;*.json)|*.freedom.json;*.json'; if ($d.ShowDialog() -eq 'OK') { $d.FileName }"`) do set "PROJETO=%%F"
)
if not defined PROJETO exit /b 0
node examples/island/apply-work.ts "%PROJETO%"
if errorlevel 1 goto fim
choice /c SN /m "Configurar mineração e plantação com backup"
if errorlevel 2 goto fim
node examples/island/apply-work.ts "%PROJETO%" --write
:fim
echo.
pause

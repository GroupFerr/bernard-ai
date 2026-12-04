@echo off
cd /d "%~dp0"
"%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe" -NoProfile -ExecutionPolicy RemoteSigned -File ".\scripts\local.ps1" Account -Login presidencia -Role fundador
if errorlevel 1 (pause & exit /b 1)
start "" "http://127.0.0.1:3100"

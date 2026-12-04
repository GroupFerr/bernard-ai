@echo off
cd /d "%~dp0"
"%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\native\powershell\pwsh.exe" -NoProfile -ExecutionPolicy RemoteSigned -File ".\scripts\local.ps1" Start
if errorlevel 1 pause

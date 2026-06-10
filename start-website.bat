@echo off
cd /d "%~dp0"

if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul
if not exist "frontend\.env" copy "frontend\.env.example" "frontend\.env" >nul

echo Starting Futurrizon HRMS...
echo Backend:  http://localhost:5000
echo Frontend: http://localhost:5173
if exist "backend\.login-credentials.local.json" echo Credentials: backend\.login-credentials.local.json
echo.

start "HRMS Backend API" cmd /k "cd /d %~dp0backend && npm.cmd run dev"
start "HRMS Frontend" cmd /k "cd /d %~dp0frontend && npm.cmd run dev -- --host 0.0.0.0"

timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

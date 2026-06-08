@echo off
cd /d "%~dp0"

where docker >nul 2>nul
if errorlevel 1 (
  echo Docker Desktop is not installed or Docker is not available.
  echo Install Docker Desktop, start it, then run this file again.
  pause
  exit /b 1
)

echo Starting Futurrizon HRMS with Docker...
echo.
echo Website: http://localhost:5173
echo API:     http://localhost:5000
echo.

docker compose up --build

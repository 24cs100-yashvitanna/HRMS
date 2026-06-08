@echo off
setlocal
cd /d "%~dp0"

echo.
echo ==========================================
echo  Futurrizon HRMS - first time setup
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install Node.js 18 or newer first.
  pause
  exit /b 1
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js and try again.
  pause
  exit /b 1
)

if not exist "backend\.env" (
  echo Creating backend\.env from backend\.env.example
  copy "backend\.env.example" "backend\.env" >nul
)

if not exist "frontend\.env" (
  echo Creating frontend\.env from frontend\.env.example
  copy "frontend\.env.example" "frontend\.env" >nul
)

echo.
echo Installing backend dependencies...
pushd backend
call npm.cmd install
if errorlevel 1 (
  echo Backend dependency install failed.
  popd
  pause
  exit /b 1
)

echo.
echo Preparing Prisma and database...
call npx.cmd prisma generate
if errorlevel 1 (
  echo Prisma generate failed.
  popd
  pause
  exit /b 1
)

call npx.cmd prisma migrate deploy
if errorlevel 1 (
  echo Database migration failed.
  echo Make sure PostgreSQL is running and setup-database.sql has been run.
  popd
  pause
  exit /b 1
)

call npm.cmd run seed
if errorlevel 1 (
  echo Database seed failed.
  popd
  pause
  exit /b 1
)
popd

echo.
echo Installing frontend dependencies...
pushd frontend
call npm.cmd install
if errorlevel 1 (
  echo Frontend dependency install failed.
  popd
  pause
  exit /b 1
)
popd

echo.
echo Setup complete.
echo Next time, double-click start-website.bat.
echo.
pause

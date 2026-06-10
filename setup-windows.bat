@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo.
echo ==========================================
echo  Futurrizon HRMS - first time setup
echo ==========================================
echo.

call :require_command node "Node.js 18 or newer is required."
if errorlevel 1 goto :failed

call :require_command npm.cmd "npm was not found. Reinstall Node.js."
if errorlevel 1 goto :failed

for /f "tokens=1 delims=." %%V in ('node -p "process.versions.node"') do set "NODE_MAJOR=%%V"
if %NODE_MAJOR% LSS 18 (
  echo ERROR: Node.js 18 or newer is required. Found:
  node --version
  goto :failed
)

set "PSQL_EXE="
for /f "delims=" %%P in ('where psql.exe 2^>nul') do if not defined PSQL_EXE set "PSQL_EXE=%%P"

if not defined PSQL_EXE (
  for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "Get-ChildItem (Join-Path $env:ProgramFiles 'PostgreSQL') -Filter psql.exe -Recurse -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName"`) do set "PSQL_EXE=%%P"
)

if not defined PSQL_EXE (
  echo ERROR: PostgreSQL command-line tool psql.exe was not found.
  echo Install PostgreSQL with Command Line Tools enabled, then run this setup again.
  goto :failed
)

echo PostgreSQL client: "%PSQL_EXE%"
set "PGHOST=localhost"
set "PGPORT=5432"
set "PGADMIN=postgres"

set /p "PGHOST_INPUT=PostgreSQL host [localhost]: "
if defined PGHOST_INPUT set "PGHOST=%PGHOST_INPUT%"
set /p "PGPORT_INPUT=PostgreSQL port [5432]: "
if defined PGPORT_INPUT set "PGPORT=%PGPORT_INPUT%"
set /p "PGADMIN_INPUT=PostgreSQL administrator [postgres]: "
if defined PGADMIN_INPUT set "PGADMIN=%PGADMIN_INPUT%"
set /p "PGPASSWORD=PostgreSQL password for %PGADMIN%: "

echo.
echo Validating PostgreSQL connection...
"%PSQL_EXE%" -X -w -h "%PGHOST%" -p "%PGPORT%" -U "%PGADMIN%" -d postgres -v ON_ERROR_STOP=1 -c "SELECT 1;" >nul
if errorlevel 1 (
  echo ERROR: Could not connect to PostgreSQL.
  echo Check that PostgreSQL is running and that the host, port, user, and password are correct.
  goto :failed
)

echo Creating or updating the HRMS database and user...
"%PSQL_EXE%" -X -w -h "%PGHOST%" -p "%PGPORT%" -U "%PGADMIN%" -d postgres -f "%~dp0setup-database.sql"
if errorlevel 1 (
  echo ERROR: Database initialization failed.
  goto :failed
)

if not exist "backend\.env.example" (
  echo ERROR: backend\.env.example is missing.
  goto :failed
)
if not exist "frontend\.env.example" (
  echo ERROR: frontend\.env.example is missing.
  goto :failed
)

if not exist "backend\.env" (
  echo Creating backend\.env...
  copy /y "backend\.env.example" "backend\.env" >nul
  if errorlevel 1 goto :env_failed
  for /f "delims=" %%S in ('powershell -NoProfile -Command "[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLowerInvariant()"') do set "HRMS_JWT_SECRET=%%S"
  powershell -NoProfile -Command "$path='backend\.env'; $content=Get-Content -LiteralPath $path; $replacement='JWT_SECRET=' + $env:HRMS_JWT_SECRET; $updated=$content | ForEach-Object { if ($_ -match '^JWT_SECRET=') { $replacement } else { $_ } }; Set-Content -LiteralPath $path -Value $updated -Encoding ascii"
  if errorlevel 1 goto :env_failed
)

if not exist "frontend\.env" (
  echo Creating frontend\.env...
  copy /y "frontend\.env.example" "frontend\.env" >nul
  if errorlevel 1 goto :env_failed
)

set "HRMS_DATABASE_URL=postgresql://hrms_user:hrms123@%PGHOST%:%PGPORT%/hrms_db?schema=public"
powershell -NoProfile -Command "$path='backend\.env'; $content=Get-Content -LiteralPath $path; $replacement='DATABASE_URL=\"' + $env:HRMS_DATABASE_URL + '\"'; $updated=$content | ForEach-Object { if ($_ -match '^DATABASE_URL=') { $replacement } else { $_ } }; Set-Content -LiteralPath $path -Value $updated -Encoding ascii"
if errorlevel 1 (
  echo ERROR: Could not update DATABASE_URL in backend\.env.
  goto :failed
)

echo.
echo Installing backend dependencies...
pushd backend
call npm.cmd install
if errorlevel 1 (
  popd
  echo ERROR: Backend dependency installation failed.
  goto :failed
)

echo.
echo Generating Prisma Client...
call npx.cmd prisma generate
if errorlevel 1 (
  popd
  echo ERROR: Prisma Client generation failed.
  goto :failed
)

echo.
echo Applying database migrations...
call npx.cmd prisma migrate deploy
if errorlevel 1 (
  popd
  echo ERROR: Prisma migrations failed.
  goto :failed
)

echo.
echo Seeding initial accounts and invitation links...
call npm.cmd run seed
if errorlevel 1 (
  popd
  echo ERROR: Database seed failed.
  goto :failed
)
popd

echo.
echo Installing frontend dependencies...
pushd frontend
call npm.cmd install
if errorlevel 1 (
  popd
  echo ERROR: Frontend dependency installation failed.
  goto :failed
)
popd

set "PGPASSWORD="
echo.
echo ==========================================
echo  Setup completed successfully
echo ==========================================
echo.
echo Start the HRMS with start-website.bat
echo Local sign-in credentials: backend\.login-credentials.local.json
echo.
pause
exit /b 0

:require_command
where %~1 >nul 2>nul
if errorlevel 1 (
  echo ERROR: %~2
  exit /b 1
)
exit /b 0

:env_failed
echo ERROR: Environment file creation failed.

:failed
set "PGPASSWORD="
echo.
echo Setup did not complete. Fix the error above and run setup-windows.bat again.
echo It is safe to rerun the setup.
echo.
pause
exit /b 1

# Easiest Way To Run Futurrizon HRMS

This is the simplest setup for another Windows PC.

## First Time

1. Install Docker Desktop.
2. Start Docker Desktop and wait until it says Docker is running.
3. Copy this full project folder to the PC.
4. Double-click:

```text
docker-start.bat
```

Docker will automatically start:

- PostgreSQL database
- Backend API
- Frontend website

Open:

```text
http://localhost:5173
```

## Login

```text
admin@futurrizon.co
demo1234
```

Other demo accounts:

```text
hr@futurrizon.co
manager@futurrizon.co
employee@futurrizon.co
```

All use:

```text
demo1234
```

## Stop The Website

Press `Ctrl + C` in the Docker terminal, or double-click:

```text
docker-stop.bat
```

## Reset All Database Data

Only do this if you want to delete local Docker database data:

```powershell
docker compose down -v
```

Then start again:

```powershell
docker compose up --build
```

# HRMS Production Readiness Notes

## Runtime Configuration

- Frontend API base: `VITE_API_BASE_URL`
- Backend port: `PORT`
- Backend allowed origins: `CLIENT_URL` plus comma-separated `CLIENT_URLS`
- Required backend secrets: `DATABASE_URL`, `JWT_SECRET`
- Optional policy storage override: `POLICY_STORAGE_ROOT`

For local development, keep the frontend and backend aligned:

```text
VITE_API_BASE_URL=http://localhost:5000/api
PORT=5000
CLIENT_URL=http://localhost:5173
```

## Health Checks

- Liveness: `GET /api/health`
- Readiness: `GET /api/health/ready`

Readiness checks PostgreSQL through Prisma and should be used by deployment platforms before routing traffic.

## Attendance

Attendance uses a simple authenticated check-in and check-out workflow. It does not request browser location permission, collect coordinates, or enforce office geofencing.

## Document Storage

Policy documents currently default to local storage at `backend/storage/policies`. For a single-server deployment this is acceptable for MVP use.

For multi-instance or containerized production, set `POLICY_STORAGE_ROOT` to a durable mounted volume or replace the storage adapter with object storage. The database already stores file metadata, checksum, MIME type, and storage path.

## Restart Behavior

The backend validates its database connection during startup and disconnects Prisma during `SIGINT`/`SIGTERM` shutdown. Process managers should still supervise the Node process and restart it if startup fails.

## Remaining Operational Follow-Up

- Rotate `JWT_SECRET` for each environment.
- Keep `CLIENT_URLS` narrow in production.
- Add deployment-level log collection for stdout/stderr.
- Add scheduled backup and restore testing for PostgreSQL and policy file storage.

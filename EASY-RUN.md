# Easiest Way To Run Futurrizon HRMS

This is the simplest setup for another Windows PC.

## First Time

1. Install Node.js 18 or newer.
2. Install PostgreSQL and make sure the service is running.
3. Clone or copy this full project folder to the PC.
4. Double-click:

```text
setup-windows.bat
```

5. Enter the PostgreSQL administrator password when setup asks for it.
6. After setup finishes, double-click:

```text
start-website.bat
```

Open:

```text
http://localhost:5173
```

`setup-windows.bat` automatically validates PostgreSQL, creates the database
and application user when missing, installs dependencies, generates Prisma
Client, applies migrations, and seeds the demo accounts. It is safe to run
the setup again.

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

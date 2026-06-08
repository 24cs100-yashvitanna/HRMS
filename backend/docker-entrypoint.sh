#!/bin/sh
set -eu

cd /app

echo "Running Prisma generate..."
npm run prisma:generate

echo "Running Prisma migrate deploy..."
npm run prisma:migrate:deploy

echo "Running seed..."
npm run seed

echo "Starting backend..."
exec npm start
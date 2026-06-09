\set ON_ERROR_STOP on

SELECT 'CREATE ROLE hrms_user LOGIN PASSWORD ''hrms123'''
WHERE NOT EXISTS (
  SELECT 1 FROM pg_roles WHERE rolname = 'hrms_user'
)\gexec

ALTER ROLE hrms_user WITH LOGIN PASSWORD 'hrms123';

SELECT 'CREATE DATABASE hrms_db OWNER hrms_user'
WHERE NOT EXISTS (
  SELECT 1 FROM pg_database WHERE datname = 'hrms_db'
)\gexec

ALTER DATABASE hrms_db OWNER TO hrms_user;
GRANT ALL PRIVILEGES ON DATABASE hrms_db TO hrms_user;

CREATE OR REPLACE FUNCTION pg_temp.merge_department(source_name TEXT, target_name TEXT)
RETURNS VOID AS $$
DECLARE
  source_id INTEGER;
  target_id INTEGER;
  source_head_id INTEGER;
  source_designation RECORD;
  target_designation_id INTEGER;
BEGIN
  SELECT "id", "headId"
  INTO source_id, source_head_id
  FROM "Department"
  WHERE "name" = source_name;

  IF source_id IS NULL THEN
    RETURN;
  END IF;

  SELECT "id"
  INTO target_id
  FROM "Department"
  WHERE "name" = target_name;

  IF target_id IS NULL THEN
    UPDATE "Department"
    SET "name" = target_name
    WHERE "id" = source_id;

    UPDATE "Employee"
    SET "department" = target_name
    WHERE "departmentId" = source_id OR "department" = source_name;

    UPDATE "PerformanceParameter"
    SET "department" = target_name
    WHERE "departmentId" = source_id OR "department" = source_name;

    UPDATE "LifecycleTaskTemplate"
    SET "assigneeDepartment" = target_name
    WHERE "assigneeDepartment" = source_name;

    UPDATE "LifecycleTask"
    SET "assigneeDepartment" = target_name
    WHERE "assigneeDepartment" = source_name;

    RETURN;
  END IF;

  UPDATE "Department"
  SET "headId" = COALESCE("headId", source_head_id)
  WHERE "id" = target_id;

  UPDATE "Employee"
  SET "departmentId" = target_id,
      "department" = target_name
  WHERE "departmentId" = source_id;

  FOR source_designation IN
    SELECT "id", "name"
    FROM "Designation"
    WHERE "departmentId" = source_id
  LOOP
    SELECT "id"
    INTO target_designation_id
    FROM "Designation"
    WHERE "name" = source_designation."name"
      AND "departmentId" = target_id;

    IF target_designation_id IS NULL THEN
      UPDATE "Designation"
      SET "departmentId" = target_id
      WHERE "id" = source_designation."id";
    ELSE
      UPDATE "Employee"
      SET "designationId" = target_designation_id
      WHERE "designationId" = source_designation."id";

      DELETE FROM "Designation"
      WHERE "id" = source_designation."id";
    END IF;
  END LOOP;

  UPDATE "PerformanceParameter"
  SET "departmentId" = target_id,
      "department" = target_name
  WHERE "departmentId" = source_id;

  UPDATE "Employee"
  SET "department" = target_name
  WHERE "department" = source_name;

  UPDATE "PerformanceParameter"
  SET "department" = target_name
  WHERE "department" = source_name;

  UPDATE "LifecycleTaskTemplate"
  SET "assigneeDepartment" = target_name
  WHERE "assigneeDepartment" = source_name;

  UPDATE "LifecycleTask"
  SET "assigneeDepartment" = target_name
  WHERE "assigneeDepartment" = source_name;

  DELETE FROM "Department"
  WHERE "id" = source_id;
END;
$$ LANGUAGE plpgsql;

SELECT pg_temp.merge_department('Engineering', 'Technology');
SELECT pg_temp.merge_department('People Ops', 'HR');
SELECT pg_temp.merge_department('Sales', 'Business');

INSERT INTO "Department" ("name", "createdAt", "updatedAt")
VALUES
  ('HR', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('Technology', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('Business', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('Finance', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;

SELECT pg_temp.merge_department('Design', 'Technology');
SELECT pg_temp.merge_department('Product', 'Technology');
SELECT pg_temp.merge_department('Science', 'Technology');
SELECT pg_temp.merge_department('science', 'Technology');
SELECT pg_temp.merge_department('Marketing', 'Business');

UPDATE "Employee" employee
SET "departmentId" = department."id",
    "department" = department."name"
FROM "Department" department
WHERE employee."departmentId" = department."id"
  AND employee."department" IS DISTINCT FROM department."name";

UPDATE "Employee"
SET "departmentId" = (SELECT "id" FROM "Department" WHERE "name" = 'HR'),
    "department" = 'HR'
WHERE "departmentId" IS NULL
  AND LOWER(COALESCE("department", '')) IN ('hr', 'people ops');

UPDATE "Employee"
SET "departmentId" = (SELECT "id" FROM "Department" WHERE "name" = 'Technology'),
    "department" = 'Technology'
WHERE "departmentId" IS NULL
  AND LOWER(COALESCE("department", '')) IN ('engineering', 'technology', 'design', 'product', 'science');

UPDATE "Employee"
SET "departmentId" = (SELECT "id" FROM "Department" WHERE "name" = 'Business'),
    "department" = 'Business'
WHERE "departmentId" IS NULL
  AND LOWER(COALESCE("department", '')) IN ('sales', 'marketing', 'business');

UPDATE "Employee"
SET "departmentId" = (SELECT "id" FROM "Department" WHERE "name" = 'Finance'),
    "department" = 'Finance'
WHERE "departmentId" IS NULL
  AND LOWER(COALESCE("department", '')) = 'finance';

UPDATE "PerformanceParameter" parameter
SET "department" = department."name"
FROM "Department" department
WHERE parameter."departmentId" = department."id"
  AND parameter."department" IS DISTINCT FROM department."name";

UPDATE "PerformanceParameter"
SET "departmentId" = (SELECT "id" FROM "Department" WHERE "name" = 'HR'),
    "department" = 'HR'
WHERE "departmentId" IS NULL
  AND LOWER(COALESCE("department", '')) IN ('hr', 'people ops');

UPDATE "PerformanceParameter"
SET "departmentId" = (SELECT "id" FROM "Department" WHERE "name" = 'Technology'),
    "department" = 'Technology'
WHERE "departmentId" IS NULL
  AND LOWER(COALESCE("department", '')) IN ('engineering', 'technology', 'design', 'product', 'science');

UPDATE "PerformanceParameter"
SET "departmentId" = (SELECT "id" FROM "Department" WHERE "name" = 'Business'),
    "department" = 'Business'
WHERE "departmentId" IS NULL
  AND LOWER(COALESCE("department", '')) IN ('sales', 'marketing', 'business');

DROP FUNCTION pg_temp.merge_department(TEXT, TEXT);

function normalizeKey(entity) {
  const key = entity?.employeeId || entity?.id || null;
  return key === null || key === undefined ? null : String(key);
}

export function getEmployeeIdentity(employee) {
  if (!employee) return null;
  return {
    id: employee.id || employee.employeeId || null,
    name: employee.name || employee.employeeName || null,
    departmentId: employee.departmentId || null,
    department: employee.department || null,
    designation: employee.designation || employee.title || null,
  };
}

export function getDirectReports(employees, manager) {
  const managerKey = normalizeKey(manager);
  if (!managerKey) return [];

  return employees.filter((employee) => employee.reportingManagerId !== null && employee.reportingManagerId !== undefined && String(employee.reportingManagerId) === managerKey);
}

export function getTeamTree(employees, manager, visited = new Set()) {
  const managerKey = normalizeKey(manager);
  if (!managerKey || visited.has(managerKey)) return [];
  visited.add(managerKey);

  const directReports = getDirectReports(employees, manager);
  const nested = directReports.flatMap((employee) => getTeamTree(employees, employee, visited));
  return [...directReports, ...nested];
}

export function hasDirectReports(employees, manager) {
  return getDirectReports(employees, manager).length > 0;
}

export function getManagerOptions(employees, departmentId = null) {
  return employees
    .filter((employee) => employee.isManager)
    .filter((employee) => !departmentId || employee.departmentId === departmentId)
    .map((employee) => ({
      value: employee.id,
      label: employee.name,
      subtitle: `${employee.title} · ${employee.department}`,
    }));
}

export function getReportingPath(employees, employee) {
  const path = [];
  let current = employee;
  const visited = new Set();

  while (current?.reportingManagerId) {
    const managerId = String(current.reportingManagerId);
    if (visited.has(managerId)) break;
    visited.add(managerId);

    const manager = employees.find((item) => String(item.id) === managerId);
    if (!manager) break;
    path.push(manager);
    current = manager;
  }

  return path;
}

export function canAccessTeamTools(user, employees) {
  if (!user) return false;
  if (user.role === "admin" || user.role === "hr") return true;
  if (Number(user.directReportsCount || 0) > 0) return true;
  return hasDirectReports(employees, user);
}

export function scopeEmployeesToHierarchy(employees, user) {
  if (!user) return [];
  if (user.role === "admin") return employees;
  if (user.role === "hr") return getTeamTree(employees, user);

  const directReports = getDirectReports(employees, user);
  return directReports.length > 0 ? getTeamTree(employees, user) : employees.filter((employee) => employee.id === user.employeeId);
}

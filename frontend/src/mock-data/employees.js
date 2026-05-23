// Departments, roles, employees mock data

export const DEPARTMENTS = [
  { id: "eng", name: "Engineering", head: "Maya Okonkwo", members: 14, color: "#3a5742" },
  { id: "design", name: "Design", head: "Theo Lindqvist", members: 6, color: "#c25a3a" },
  { id: "product", name: "Product", head: "Hana Saito", members: 5, color: "#7a8a3a" },
  { id: "people", name: "People Ops", head: "Amara Diallo", members: 4, color: "#9a6b3a" },
  { id: "finance", name: "Finance", head: "Lucas Brenner", members: 3, color: "#4a6d8c" },
  { id: "sales", name: "Sales", head: "Priya Raman", members: 8, color: "#b8843a" },
  { id: "marketing", name: "Marketing", head: "Rafael Costa", members: 5, color: "#6a4a82" },
];

export const ROLES = [
  { id: "admin", name: "Administrator", users: 3, permissions: 42 },
  { id: "hr-mgr", name: "HR Manager", users: 4, permissions: 28 },
  { id: "manager", name: "Department Manager", users: 7, permissions: 18 },
  { id: "employee", name: "Employee", users: 31, permissions: 9 },
  { id: "finance", name: "Finance Lead", users: 2, permissions: 22 },
];

const AVATARS = [
  "https://images.unsplash.com/photo-1697063882499-f7fca7d2d713?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHw0fHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=240",
  "https://images.unsplash.com/photo-1633625510483-c177f4308f33?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHwzfHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=240",
  "https://images.unsplash.com/photo-1609371497456-3a55a205d5eb?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHwxfHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=240",
  "https://images.unsplash.com/photo-1609436132311-e4b0c9370469?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHwyfHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=240",
  "https://images.pexels.com/photos/33646670/pexels-photo-33646670.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=240&w=240",
  "https://images.pexels.com/photos/8111893/pexels-photo-8111893.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=240&w=240",
];

const FIRST = ["Maya", "Theo", "Hana", "Amara", "Lucas", "Priya", "Rafael", "Noa", "Idris", "Sofía",
  "Kenji", "Eleni", "Mateus", "Aisha", "Caleb", "Yara", "Dmitri", "Anika", "Felix", "Tomás",
  "Liana", "Niko", "Mira", "Jonas", "Sade", "Wren", "Otis", "Lia", "Asher", "Selma",
  "Kai", "Ines", "Ravi", "Gemma", "Bodhi", "Halle", "Owen", "Esme", "Cyrus", "Iris",
  "Jude", "Nadia", "Ezra", "Yusuf", "Talia", "Marlowe", "Ronan", "Cleo", "Hugo", "Saoirse"];

const LAST = ["Okonkwo", "Lindqvist", "Saito", "Diallo", "Brenner", "Raman", "Costa", "Patel", "Abara", "Vega",
  "Tanaka", "Papadopoulos", "Fernandes", "Khan", "Bennett", "Haddad", "Volkov", "Sharma", "Wagner", "Almeida",
  "Petrov", "Holm", "Acharya", "Lindgren", "Ojo", "Carmichael", "Kowalski", "Russo", "Berge", "Andersson",
  "Nakamura", "Ortega", "Joshi", "Whitfield", "Kapoor", "McKenna", "Sinclair", "Larsen", "Khoury", "Bjornson"];

const TITLES = {
  eng: ["Senior Engineer", "Engineering Manager", "Staff Engineer", "Backend Engineer", "Frontend Engineer", "Platform Engineer"],
  design: ["Product Designer", "Design Lead", "UX Researcher", "Brand Designer"],
  product: ["Product Manager", "Senior PM", "Product Operations"],
  people: ["People Partner", "Talent Acquisition", "People Ops Lead"],
  finance: ["Financial Analyst", "Controller", "Finance Lead"],
  sales: ["Account Executive", "Sales Engineer", "VP Sales", "SDR"],
  marketing: ["Content Strategist", "Brand Marketing", "Growth Marketing", "Marketing Lead"],
};

const LOCATIONS = ["Lisbon, PT", "Oslo, NO", "Berlin, DE", "Singapore, SG", "Austin, US", "Toronto, CA", "Bangalore, IN", "Cape Town, ZA", "São Paulo, BR", "Tokyo, JP"];
const TYPES = ["Full-time", "Full-time", "Full-time", "Contract", "Part-time"];
const STATUSES = ["Active", "Active", "Active", "Active", "On Leave", "Probation"];

function seededRandom(seed) {
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

const pick = (arr, i) => arr[Math.floor(seededRandom(i) * arr.length)];

const RAW_EMPLOYEES = Array.from({ length: 47 }).map((_, i) => {
  const seed = i + 1;
  const first = pick(FIRST, seed * 3 + 11);
  const last = pick(LAST, seed * 5 + 7);
  const dept = pick(DEPARTMENTS, seed * 2 + 3);
  const title = pick(TITLES[dept.id] || ["Specialist"], seed * 7 + 1);
  const year = 2018 + Math.floor(seededRandom(seed + 100) * 7);
  const month = 1 + Math.floor(seededRandom(seed + 200) * 12);
  const day = 1 + Math.floor(seededRandom(seed + 300) * 27);
  const salary = 48000 + Math.floor(seededRandom(seed + 400) * 120000);
  return {
    id: `EMP-${String(1000 + i)}`,
    code: `NW-${String(1000 + i)}`,
    name: `${first} ${last}`,
    firstName: first,
    lastName: last,
    email: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + "@futurrizon.co",
    phone: `+1 (415) ${100 + Math.floor(seededRandom(seed + 500) * 899)}-${1000 + Math.floor(seededRandom(seed + 600) * 8999)}`,
    avatar: AVATARS[i % AVATARS.length],
    department: dept.name,
    departmentId: dept.id,
    title,
    employmentType: pick(TYPES, seed + 17),
    location: pick(LOCATIONS, seed + 23),
    manager: i > 6 ? `${pick(FIRST, seed + 99)} ${pick(LAST, seed + 88)}` : "—",
    joinedAt: `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`,
    birthday: `${1985 + Math.floor(seededRandom(seed + 700) * 15)}-${String(1 + Math.floor(seededRandom(seed + 800) * 12)).padStart(2,'0')}-${String(1 + Math.floor(seededRandom(seed + 900) * 27)).padStart(2,'0')}`,
    status: pick(STATUSES, seed + 41),
    salary,
    currency: "INR",
    skills: ["Communication", "Leadership", "Strategy", "React", "Figma", "SQL"].filter((_, k) => seededRandom(seed + k * 13) > 0.55).slice(0, 4),
  };
});

const REPORTING_MANAGER_INDEX = {
  1: 0,
  3: 0,
  4: 1,
  5: 1,
  6: 0,
  7: 6,
  8: 6,
  9: 3,
  10: 3,
  11: 10,
  12: 10,
  13: 1,
  14: 13,
  15: 13,
  16: 13,
  17: 13,
  18: 13,
  19: 13,
  20: 13,
  21: 10,
  22: 13,
  23: 13,
  24: 6,
  25: 6,
  26: 6,
  27: 1,
  28: 1,
  29: 3,
  30: 3,
  31: 13,
  32: 13,
  33: 13,
  34: 10,
  35: 10,
  36: 6,
  37: 6,
  38: 13,
  39: 13,
  40: 13,
  41: 1,
  42: 1,
  43: 3,
  44: 3,
  45: 13,
  46: 13,
};

const ROLE_BY_INDEX = {
  0: "admin",
  1: "hr",
  3: "hr",
  6: "employee",
  10: "employee",
  13: "employee",
};

export const EMPLOYEES = RAW_EMPLOYEES.map((employee, index) => {
  const managerIndex = REPORTING_MANAGER_INDEX[index];
  const managerRecord = managerIndex == null ? null : RAW_EMPLOYEES[managerIndex];
  const isManager = /manager|lead|head/i.test(employee.title);

  return {
    ...employee,
    designation: employee.title,
    isManager,
    role: ROLE_BY_INDEX[index] || "employee",
    reportingManagerId: managerRecord?.id || null,
    reportingManagerName: managerRecord?.name || null,
  };
});

export const CURRENT_USER = {
  ...EMPLOYEES[0],
  name: "Maya Okonkwo",
  firstName: "Maya",
  lastName: "Okonkwo",
  title: "Head of People",
  department: "People Ops",
  departmentId: "people",
  role: "Administrator",
  email: "maya.okonkwo@futurrizon.co",
};

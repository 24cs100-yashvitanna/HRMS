// Designations + Policies + Announcements + Onboarding mock data

export const DESIGNATIONS = [
  { id: "swe", name: "Software Engineer", department: "Tech", level: "IC2", count: 9, isManager: false },
  { id: "sr-swe", name: "Senior Software Engineer", department: "Tech", level: "IC3", count: 6, isManager: false },
  { id: "tl", name: "Team Lead", department: "Tech", level: "M1", count: 3, isManager: true },
  { id: "em", name: "Engineering Manager", department: "Tech", level: "M2", count: 2, isManager: true },
  { id: "pd", name: "Product Designer", department: "Business", level: "IC2", count: 4, isManager: false },
  { id: "dl", name: "Design Lead", department: "Business", level: "M1", count: 1, isManager: true },
  { id: "pm", name: "Product Manager", department: "Business", level: "IC3", count: 3, isManager: false },
  { id: "hre", name: "HR Executive", department: "HR", level: "IC2", count: 2, isManager: false },
  { id: "hrm", name: "HR Manager", department: "HR", level: "M1", count: 1, isManager: true },
  { id: "se", name: "Sales Executive", department: "Business", level: "IC2", count: 5, isManager: false },
  { id: "dh", name: "Department Head", department: "—", level: "M3", count: 4, isManager: true },
];

export const MANAGER_DESIGNATIONS = ["Team Lead", "Engineering Manager", "Manager", "Design Lead", "Department Head", "HR Manager"];

export const POLICIES = [
  { id: "P-001", title: "Code of Conduct", category: "HR", version: "v3.2", size: "412 KB", updatedAt: "2026-01-05", updatedBy: "Amara Diallo", mandatory: true },
  { id: "P-002", title: "Leave Policy 2026", category: "HR", version: "v2.1", size: "286 KB", updatedAt: "2026-01-12", updatedBy: "Amara Diallo", mandatory: true },
  { id: "P-003", title: "Work-from-Home Guidelines", category: "Operations", version: "v1.4", size: "198 KB", updatedAt: "2025-11-20", updatedBy: "Maya Okonkwo", mandatory: false },
  { id: "P-004", title: "Information Security Policy", category: "IT", version: "v4.0", size: "604 KB", updatedAt: "2025-12-08", updatedBy: "Lucas Brenner", mandatory: true },
  { id: "P-005", title: "Travel & Reimbursement", category: "Finance", version: "v2.0", size: "240 KB", updatedAt: "2025-10-14", updatedBy: "Lucas Brenner", mandatory: false },
  { id: "P-006", title: "Anti-Harassment Policy", category: "HR", version: "v1.8", size: "164 KB", updatedAt: "2025-09-30", updatedBy: "Amara Diallo", mandatory: true },
  { id: "P-007", title: "Data Privacy & GDPR", category: "Legal", version: "v2.2", size: "528 KB", updatedAt: "2025-12-22", updatedBy: "Lucas Brenner", mandatory: true },
];

export const ANNOUNCEMENTS = [
  { id: "A-1", title: "Q1 All-Hands meeting on Feb 28", body: "Join us for the company-wide Q1 review at 10:00 CET. Recording will be shared after.", category: "Company", priority: "High", author: "Maya Okonkwo", postedAt: "2026-02-18", pinned: true },
  { id: "A-2", title: "New leave policy effective March 1", body: "Updated annual leave allocation to 24 days. Review the new policy document in the Policies section.", category: "HR", priority: "Medium", author: "Amara Diallo", postedAt: "2026-02-15", pinned: true },
  { id: "A-3", title: "Office closed on Feb 24 (regional holiday)", body: "Lisbon and Berlin offices will be closed. Remote teams operate as usual.", category: "Operations", priority: "Medium", author: "Operations Team", postedAt: "2026-02-12", pinned: false },
  { id: "A-4", title: "Welcome Avery Vela — Senior Product Designer", body: "Please join us in welcoming Avery to the Design team! They start on March 3rd.", category: "People", priority: "Low", author: "Amara Diallo", postedAt: "2026-02-10", pinned: false },
  { id: "A-5", title: "Performance review cycle opens Feb 1", body: "Self-assessments are due by Feb 8. Manager reviews by Feb 18. Read the full timeline on the People page.", category: "HR", priority: "Medium", author: "Amara Diallo", postedAt: "2026-01-30", pinned: false },
  { id: "A-6", title: "Health insurance enrollment window", body: "Open enrollment closes Feb 28. Update beneficiaries and dependents in your profile.", category: "Benefits", priority: "High", author: "People Ops", postedAt: "2026-02-01", pinned: false },
];

export const ONBOARDING_TASKS = [
  { id: "T1", label: "Submit ID & address proof", required: true, owner: "Employee" },
  { id: "T2", label: "Sign offer letter", required: true, owner: "Employee" },
  { id: "T3", label: "Complete tax forms (W4)", required: true, owner: "Employee" },
  { id: "T4", label: "Bank account details for payroll", required: true, owner: "Employee" },
  { id: "T5", label: "Emergency contact information", required: true, owner: "Employee" },
  { id: "T6", label: "Acknowledge Code of Conduct", required: true, owner: "Employee" },
  { id: "T7", label: "Acknowledge Information Security Policy", required: true, owner: "Employee" },
  { id: "T8", label: "Complete IT setup & laptop assignment", required: true, owner: "IT" },
  { id: "T9", label: "Schedule welcome 1:1 with manager", required: false, owner: "Manager" },
  { id: "T10", label: "Add to team Slack & calendar", required: false, owner: "Manager" },
];

// Per-employee onboarding progress (admin/hr view)
function rand(s) { const x = Math.sin(s) * 10000; return x - Math.floor(x); }

export const ONBOARDING_PROGRESS = [
  { employeeId: "EMP-1043", name: "Avery Vela", title: "Senior Product Designer", startDate: "2026-03-03", completed: 4, total: 10, docsVerified: false, status: "In Progress" },
  { employeeId: "EMP-1044", name: "Rosa Nyland", title: "Staff Backend Engineer", startDate: "2026-03-10", completed: 2, total: 10, docsVerified: false, status: "In Progress" },
  { employeeId: "EMP-1045", name: "Kian Park", title: "Talent Partner", startDate: "2026-03-17", completed: 0, total: 10, docsVerified: false, status: "Not Started" },
  { employeeId: "EMP-1042", name: "Naomi Acheampong", title: "Account Executive", startDate: "2026-02-24", completed: 9, total: 10, docsVerified: true, status: "In Progress" },
  { employeeId: "EMP-1041", name: "Léa Bossi", title: "Growth Marketing Lead", startDate: "2026-02-17", completed: 10, total: 10, docsVerified: true, status: "Completed" },
];

// Notice board items (lighter, recent)
export const NOTICES = [
  { id: "N1", title: "Annual policy refresh — read by Feb 28", date: "2026-02-18", icon: "FileText" },
  { id: "N2", title: "Office maintenance — Lisbon, Feb 22", date: "2026-02-16", icon: "Wrench" },
  { id: "N3", title: "New mental health benefits added", date: "2026-02-10", icon: "Heart" },
];

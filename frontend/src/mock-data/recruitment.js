function rand(s) { const x = Math.sin(s) * 10000; return x - Math.floor(x); }

export const PIPELINE_STAGES = [
  { id: "applied", name: "Applied", color: "#9a9a8c" },
  { id: "screening", name: "Screening", color: "#4a6d8c" },
  { id: "interview", name: "Interview", color: "#7a8a3a" },
  { id: "offer", name: "Offer", color: "#c25a3a" },
  { id: "hired", name: "Hired", color: "#3a5742" },
];

export const JOBS = [
  { id: "J-101", title: "Senior Product Designer", department: "Design", location: "Remote — EU", type: "Full-time", openings: 2, applicants: 84, posted: "2026-01-12", status: "Open" },
  { id: "J-102", title: "Staff Backend Engineer", department: "Engineering", location: "Berlin, DE", type: "Full-time", openings: 1, applicants: 142, posted: "2026-01-04", status: "Open" },
  { id: "J-103", title: "Talent Partner", department: "People Ops", location: "Lisbon, PT", type: "Full-time", openings: 1, applicants: 39, posted: "2026-01-20", status: "Open" },
  { id: "J-104", title: "Account Executive — EMEA", department: "Sales", location: "London, UK", type: "Full-time", openings: 3, applicants: 96, posted: "2025-12-22", status: "Open" },
  { id: "J-105", title: "Growth Marketing Lead", department: "Marketing", location: "Remote — Global", type: "Full-time", openings: 1, applicants: 58, posted: "2026-02-01", status: "Open" },
  { id: "J-106", title: "Frontend Engineer (React)", department: "Engineering", location: "Singapore, SG", type: "Contract", openings: 1, applicants: 71, posted: "2025-11-18", status: "Closed" },
];

const AVATARS = [
  "https://images.unsplash.com/photo-1697063882499-f7fca7d2d713?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHw0fHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=160",
  "https://images.unsplash.com/photo-1633625510483-c177f4308f33?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHwzfHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=160",
  "https://images.unsplash.com/photo-1609371497456-3a55a205d5eb?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHwxfHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=160",
  "https://images.unsplash.com/photo-1609436132311-e4b0c9370469?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTN8MHwxfHNlYXJjaHwyfHxkaXZlcnNlJTIwcHJvZmVzc2lvbmFsJTIwaGVhZHNob3RzfGVufDB8fHx8MTc3OTM1NzgzNHww&ixlib=rb-4.1.0&q=85&w=160",
  "https://images.pexels.com/photos/33646670/pexels-photo-33646670.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=160&w=160",
  "https://images.pexels.com/photos/8111893/pexels-photo-8111893.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=160&w=160",
];

const FIRST = ["Avery", "Rosa", "Kian", "Naomi", "Jonah", "Sana", "Léa", "Tomi", "Quinn", "Mara", "Yusra", "Devon", "Pia", "Arlo", "Imani", "Caspar", "Linnea", "Otis", "Sigrid", "Aurelio", "Tessa", "Beni", "Cora", "Jules", "Roman", "Lior", "Aiko", "Marius", "Thalia", "Reza"];
const LAST = ["Vela", "Nyland", "Park", "Acheampong", "Halloran", "Khoury", "Bossi", "Lindh", "Marchetti", "Tórreson", "Stenhouse", "Kapoor", "Beaumont", "Lima", "Voss"];

export const CANDIDATES = Array.from({ length: 24 }).map((_, i) => {
  const seed = i + 1;
  const first = FIRST[Math.floor(rand(seed * 3) * FIRST.length)];
  const last = LAST[Math.floor(rand(seed * 7) * LAST.length)];
  const job = JOBS[Math.floor(rand(seed * 11) * 5)];
  const stage = PIPELINE_STAGES[Math.floor(rand(seed * 13) * PIPELINE_STAGES.length)];
  return {
    id: `C-${500 + i}`,
    name: `${first} ${last}`,
    email: `${first}.${last}`.toLowerCase() + "@mail.com",
    avatar: AVATARS[i % AVATARS.length],
    jobId: job.id,
    jobTitle: job.title,
    stage: stage.id,
    stageName: stage.name,
    appliedAt: `2026-01-${String(2 + Math.floor(rand(seed * 17) * 27)).padStart(2,'0')}`,
    experience: 1 + Math.floor(rand(seed * 19) * 14),
    rating: 3 + Math.floor(rand(seed * 23) * 3),
    source: ["LinkedIn", "Referral", "Company Site", "Indeed"][Math.floor(rand(seed * 29) * 4)],
    location: ["Berlin, DE", "Lisbon, PT", "London, UK", "Remote", "Amsterdam, NL"][Math.floor(rand(seed * 31) * 5)],
  };
});

export const INTERVIEWS = [
  { id: "I-1", candidate: "Avery Vela", job: "Senior Product Designer", date: "2026-02-12", time: "10:00", panel: ["Theo L.", "Hana S."], round: "Portfolio Review", type: "Video" },
  { id: "I-2", candidate: "Rosa Nyland", job: "Staff Backend Engineer", date: "2026-02-12", time: "14:30", panel: ["Maya O.", "Idris A."], round: "System Design", type: "Onsite" },
  { id: "I-3", candidate: "Kian Park", job: "Talent Partner", date: "2026-02-13", time: "09:30", panel: ["Amara D."], round: "Culture Fit", type: "Video" },
  { id: "I-4", candidate: "Naomi Acheampong", job: "Account Executive", date: "2026-02-14", time: "11:00", panel: ["Priya R.", "Rafael C."], round: "Final", type: "Onsite" },
  { id: "I-5", candidate: "Léa Bossi", job: "Growth Marketing Lead", date: "2026-02-15", time: "16:00", panel: ["Rafael C."], round: "Case Study", type: "Video" },
];

export const HIRING_FUNNEL = PIPELINE_STAGES.map((s, i) => ({
  stage: s.name,
  count: CANDIDATES.filter(c => c.stage === s.id).length || (40 - i * 7),
}));

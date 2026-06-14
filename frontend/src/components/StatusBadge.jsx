import { cn } from "@/lib/utils";

const styles = {
  Active: "bg-success/10 text-success border-success/20 shadow-[0_2px_8px_hsl(var(--success)/0.08)]",
  "On Leave": "bg-warning/10 text-warning border-warning/20 shadow-[0_2px_8px_hsl(var(--warning)/0.08)]",
  Probation: "bg-info/10 text-info border-info/20 shadow-[0_2px_8px_hsl(var(--info)/0.08)]",
  Present: "bg-success/10 text-success border-success/20 shadow-[0_2px_8px_hsl(var(--success)/0.08)]",
  Late: "bg-warning/10 text-warning border-warning/20 shadow-[0_2px_8px_hsl(var(--warning)/0.08)]",
  "Checked Out": "bg-info/10 text-info border-info/20 shadow-[0_2px_8px_hsl(var(--info)/0.08)]",
  Absent: "bg-destructive/10 text-destructive border-destructive/20 shadow-[0_2px_8px_hsl(var(--destructive)/0.08)]",
  Remote: "bg-info/10 text-info border-info/20 shadow-[0_2px_8px_hsl(var(--info)/0.08)]",
  Leave: "bg-muted text-muted-foreground border-border",
  Approved: "bg-success/10 text-success border-success/20 shadow-[0_2px_8px_hsl(var(--success)/0.08)]",
  Pending: "bg-warning/10 text-warning border-warning/20 shadow-[0_2px_8px_hsl(var(--warning)/0.08)]",
  Rejected: "bg-destructive/10 text-destructive border-destructive/20 shadow-[0_2px_8px_hsl(var(--destructive)/0.08)]",
  Paid: "bg-success/10 text-success border-success/20 shadow-[0_2px_8px_hsl(var(--success)/0.08)]",
  Open: "bg-success/10 text-success border-success/20",
  Closed: "bg-muted text-muted-foreground border-border",
  "On Track": "bg-success/10 text-success border-success/20",
  "At Risk": "bg-warning/10 text-warning border-warning/20",
  "Not Started": "bg-muted text-muted-foreground border-border",
  "In Progress": "bg-warning/10 text-warning border-warning/20",
  Completed: "bg-info/10 text-info border-info/20",
  Outstanding: "bg-accent/10 text-accent border-accent/20",
  Exceeds: "bg-success/10 text-success border-success/20",
  Meets: "bg-muted text-foreground border-border",
  "Needs Improvement": "bg-destructive/10 text-destructive border-destructive/20",
};

export function StatusBadge({ status, className }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-extrabold leading-none tracking-[0.01em] transition-[background-color,border-color,box-shadow] duration-200",
        styles[status] || "bg-muted text-muted-foreground border-border",
        className
      )}
      data-testid={`status-${String(status).toLowerCase().replace(/\s/g,'-')}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  );
}

import { Inbox } from "lucide-react";

export function EmptyState({ title = "Nothing here yet", description, icon: Icon = Inbox, action }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-border/80 bg-muted/25 p-8 text-center sm:p-10">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary shadow-sm">
        <Icon className="h-6 w-6" />
      </div>
      <div className="font-display text-base font-bold text-foreground">{title}</div>
      {description && <div className="mt-2 max-w-sm text-sm font-medium leading-6 text-muted-foreground">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

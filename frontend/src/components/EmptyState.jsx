import { Inbox } from "lucide-react";

export function EmptyState({ title = "Nothing here yet", description, icon: Icon = Inbox, action }) {
  return (
    <div className="surface-card rounded-xl border-dashed p-10 flex flex-col items-center text-center">
      <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-4 shadow-sm">
        <Icon className="h-6 w-6" />
      </div>
      <div className="font-display text-base font-semibold">{title}</div>
      {description && <div className="text-sm text-muted-foreground mt-1.5 max-w-sm leading-6">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DataTableShell({ children, footer }) {
  return (
    <div className="surface-card rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        {children}
      </div>
      {footer && <div className="border-t border-border/70 bg-muted/30">{footer}</div>}
    </div>
  );
}

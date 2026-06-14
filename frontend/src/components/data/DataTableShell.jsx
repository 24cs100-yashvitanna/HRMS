export function DataTableShell({ children, footer }) {
  return (
    <div className="surface-card min-w-0 overflow-hidden rounded-xl ring-1 ring-white/45">
      <div className="max-w-full overflow-x-auto overscroll-x-contain">
        {children}
      </div>
      {footer && <div className="border-t border-border/70 bg-muted/40">{footer}</div>}
    </div>
  );
}

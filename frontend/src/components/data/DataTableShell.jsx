export function DataTableShell({ children, footer }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        {children}
      </div>
      {footer}
    </div>
  );
}

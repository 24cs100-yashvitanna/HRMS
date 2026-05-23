export function PageHeader({ overline, title, description, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {overline && <p className="overline">{overline}</p>}
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-1">{title}</h2>
        {description && <p className="text-sm text-muted-foreground mt-1">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function PageHeader({ overline, title, description, actions }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {overline && <p className="overline">{overline}</p>}
        <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1 text-foreground">{title}</h2>
        {description && <p className="text-sm text-muted-foreground mt-1.5 leading-6 max-w-3xl">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function PageHeader({ overline, title, description, actions }) {
  return (
    <div className="flex flex-col gap-4 pb-1 lg:flex-row lg:items-end lg:justify-between lg:gap-5">
      <div className="min-w-0 flex-1">
        {overline && <p className="overline">{overline}</p>}
        <h2 className="font-display mt-1.5 text-2xl font-bold leading-tight text-foreground sm:text-3xl">{title}</h2>
        {description && <p className="mt-2 max-w-3xl text-sm font-medium leading-7 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="w-full shrink-0 lg:w-auto">{actions}</div>}
    </div>
  );
}

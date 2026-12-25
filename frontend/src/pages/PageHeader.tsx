// Shared page title, so every page starts the same way
export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-6">
      {/* React 19 moves this into <head>, so each page gets its own browser tab title */}
      <title>{`${title} · Fraud Risk Engine`}</title>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
    </div>
  )
}

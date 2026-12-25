import type { ReactNode } from 'react'

// A label/value list for detail cards
export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 break-words text-right sm:text-left">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

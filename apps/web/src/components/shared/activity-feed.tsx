import type { ActivityItemViewModel } from "@dcop/types";

export function ActivityFeed({ activity }: { activity: ActivityItemViewModel[] }) {
  return (
    <div className="space-y-3">
      {activity.map((item) => (
        <div key={item.id} className="rounded-lg border bg-card px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-foreground">{item.title}</p>
            <span className="text-xs text-muted-foreground">{item.time}</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>
        </div>
      ))}
    </div>
  );
}

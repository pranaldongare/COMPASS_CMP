/** The dashboard's loading state, in the shape of what comes. */
import { Skeleton } from "@/components/ui/primitives";

export function DashboardSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-12">
        <Skeleton className="h-[32rem] rounded-2xl lg:col-span-7" />
        <Skeleton className="h-[32rem] rounded-2xl lg:col-span-5" />
      </div>
    </div>
  );
}

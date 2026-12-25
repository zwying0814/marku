import { Skeleton as SemiSkeleton } from '@douyinfe/semi-ui'

import { cn } from '@/lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return (
    <SemiSkeleton
      loading
      active
      className={cn('marku-skeleton', className)}
      placeholder={<div className="marku-skeleton-block" />}
    />
  )
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="marku-table-skeleton">
      {Array.from({ length: rows }).map((_, index) => (
        <SemiSkeleton
          key={index}
          loading
          active
          placeholder={
            <div className="marku-table-skeleton-row">
              <SemiSkeleton.Avatar size="small" />
              <SemiSkeleton.Title className="marku-table-skeleton-title" />
              <SemiSkeleton.Button className="marku-table-skeleton-button" />
              <SemiSkeleton.Button />
            </div>
          }
        />
      ))}
    </div>
  )
}

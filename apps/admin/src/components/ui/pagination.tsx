import { Pagination as SemiPagination } from '@douyinfe/semi-ui'

import { cn } from '@/lib/utils'

type PaginationProps = {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
  className?: string
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div className={cn('marku-pagination', className)}>
      <p className="marku-pagination-summary">
        共 {total} 条，第 {page} / {totalPages} 页
      </p>
      <SemiPagination
        total={total}
        pageSize={pageSize}
        currentPage={page}
        onPageChange={onPageChange}
        showTotal={false}
        hideOnSinglePage={false}
      />
    </div>
  )
}

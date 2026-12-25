import type { IconProps } from '@douyinfe/semi-icons'
import { Empty } from '@douyinfe/semi-ui'
import type { ComponentType, ReactNode } from 'react'

import { cn } from '@/lib/utils'

type SemiIcon = ComponentType<
  Pick<IconProps, 'className' | 'size' | 'style' | 'rotate' | 'spin'>
>

type EmptyStateProps = {
  icon: SemiIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn('marku-empty-state', className)}>
      <Empty
        title={title}
        description={description}
        image={
          <span className="marku-empty-icon">
            <Icon size="extra-large" />
          </span>
        }
      >
        {action}
      </Empty>
    </div>
  )
}

import { Tag } from '@douyinfe/semi-ui'
import type { HTMLAttributes } from 'react'

import { cn } from '@/lib/utils'

export type BadgeVariant =
  'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'outline'

const variants = {
  neutral: { color: 'grey', type: 'light' },
  success: { color: 'green', type: 'light' },
  warning: { color: 'amber', type: 'light' },
  danger: { color: 'red', type: 'light' },
  info: { color: 'blue', type: 'light' },
  outline: { color: 'grey', type: 'ghost' },
} as const

function getVariant(variant: BadgeVariant) {
  return variants[variant]
}

export function Badge({
  variant = 'neutral',
  className,
  children,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  const visual = getVariant(variant)
  return (
    <Tag
      className={cn('marku-badge', className)}
      color={visual.color}
      type={visual.type}
      shape="circle"
      size="small"
      aria-label={props['aria-label']}
    >
      {children}
    </Tag>
  )
}

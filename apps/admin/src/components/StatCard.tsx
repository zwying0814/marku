import type { IconProps } from '@douyinfe/semi-icons'
import { Card, Typography } from '@douyinfe/semi-ui'
import type { ComponentType, ReactNode } from 'react'

type SemiIcon = ComponentType<
  Pick<IconProps, 'className' | 'size' | 'style' | 'rotate' | 'spin'>
>

type StatCardProps = {
  label: string
  value: string
  hint?: ReactNode
  icon: SemiIcon
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: StatCardProps) {
  return (
    <Card
      shadows="hover"
      title={
        <Typography.Text type="tertiary">
          {label}
        </Typography.Text>
      }
      headerExtraContent={<Icon size="large" />}
    >
      <Typography.Title heading={2}>{value}</Typography.Title>
      {hint ? (
        <Typography.Paragraph type="tertiary">
          {hint}
        </Typography.Paragraph>
      ) : null}
    </Card>
  )
}

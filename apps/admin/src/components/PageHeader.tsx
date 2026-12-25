import { Typography } from '@douyinfe/semi-ui'
import type { ReactNode } from 'react'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="marku-page-header">
      <div className="marku-page-header-copy">
        {eyebrow ? (
          <Typography.Text className="marku-page-eyebrow">
            {eyebrow}
          </Typography.Text>
        ) : null}
        <Typography.Title heading={2} className="marku-page-title">
          {title}
        </Typography.Title>
        {description ? (
          <Typography.Paragraph className="marku-page-description">
            {description}
          </Typography.Paragraph>
        ) : null}
      </div>
      {actions ? (
        <div className="marku-page-header-actions">{actions}</div>
      ) : null}
    </header>
  )
}

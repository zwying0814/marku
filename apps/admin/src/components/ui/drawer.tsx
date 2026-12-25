import { SideSheet } from '@douyinfe/semi-ui'
import type { ReactNode } from 'react'

type DrawerProps = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: DrawerProps) {
  return (
    <SideSheet
      className={className}
      visible={open}
      onCancel={onClose}
      placement="right"
      width="min(640px, 100vw)"
      closable
      maskClosable
      closeOnEsc
      title={
        <div className="marku-sidesheet-title">
          <span>{title}</span>
          {description ? <p>{description}</p> : null}
        </div>
      }
      footer={footer}
      bodyStyle={{ padding: 0 }}
    >
      <div className="marku-sidesheet-body">{children}</div>
    </SideSheet>
  )
}

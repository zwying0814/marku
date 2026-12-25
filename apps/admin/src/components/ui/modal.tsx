import { Modal as SemiModal } from '@douyinfe/semi-ui'
import type { ReactNode } from 'react'

type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  dismissible?: boolean
}

const sizes = {
  sm: 440,
  md: 560,
  lg: 720,
  xl: 920,
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  dismissible = true,
}: ModalProps) {
  return (
    <SemiModal
      className="marku-modal"
      visible={open}
      onCancel={dismissible ? onClose : undefined}
      title={
        <div className="marku-modal-title">
          <span>{title}</span>
          {description ? <p>{description}</p> : null}
        </div>
      }
      width={sizes[size]}
      centered
      closable={dismissible}
      maskClosable={dismissible}
      closeOnEsc={dismissible}
      footer={footer ?? null}
    >
      <div className="marku-modal-body">{children}</div>
    </SemiModal>
  )
}

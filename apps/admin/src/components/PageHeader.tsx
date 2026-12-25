import { Typography } from '@douyinfe/semi-ui'
import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type PageHeaderTargets = {
  titleTarget: HTMLElement | null
  actionsTarget: HTMLElement | null
}

const PageHeaderContext = createContext<PageHeaderTargets>({
  titleTarget: null,
  actionsTarget: null,
})

export function PageHeaderProvider({
  titleTarget,
  actionsTarget,
  children,
}: PageHeaderTargets & { children: ReactNode }) {
  return (
    <PageHeaderContext.Provider value={{ titleTarget, actionsTarget }}>
      {children}
    </PageHeaderContext.Provider>
  )
}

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
  const { titleTarget, actionsTarget } = useContext(PageHeaderContext)

  return (
    <>
      {titleTarget
        ? createPortal(
            <div className="marku-header-title">
              {eyebrow ? (
                <Typography.Text
                  className="marku-header-eyebrow"
                  type="tertiary"
                >
                  {eyebrow}
                </Typography.Text>
              ) : null}
              <Typography.Title
                heading={5}
                className="marku-header-heading"
              >
                {title}
              </Typography.Title>
              {description ? (
                <Typography.Text
                  className="marku-header-description"
                  type="tertiary"
                >
                  {description}
                </Typography.Text>
              ) : null}
            </div>,
            titleTarget,
          )
        : null}
      {actions && actionsTarget
        ? createPortal(
            <div className="marku-header-page-actions">{actions}</div>,
            actionsTarget,
          )
        : null}
    </>
  )
}

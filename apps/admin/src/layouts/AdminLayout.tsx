import {
  IconChevronDown,
  IconComment,
  IconExit,
  IconGlobe,
  IconHistogram,
  IconHome,
  IconMenu,
  IconSetting,
} from '@douyinfe/semi-icons'
import {
  Badge as SemiBadge,
  Button,
  Dropdown,
  Layout,
  Nav,
  SideSheet,
  Tag,
  Tooltip,
  Typography,
} from '@douyinfe/semi-ui'
import { useQuery } from '@tanstack/react-query'
import {
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { Link, useLocation } from 'wouter'

import { PageHeaderProvider } from '@/components/PageHeader'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { adminApi } from '@/lib/admin-api'
import { queryKeys } from '@/lib/query-keys'
import { useAuthStore } from '@/stores/auth'

const navigation = [
  { name: '概览', to: '/', icon: IconHome },
  { name: '站点', to: '/sites', icon: IconGlobe },
  { name: '评论', to: '/comments', icon: IconComment },
  { name: '数据', to: '/analytics', icon: IconHistogram },
  { name: '设置', to: '/settings', icon: IconSetting },
]

const pageTitles: Record<string, string> = {
  '/': '概览',
  '/sites': '站点',
  '/comments': '评论',
  '/analytics': '数据',
  '/settings': '设置',
}

function usePageTitle() {
  const [pathname] = useLocation()
  if (pageTitles[pathname]) return pageTitles[pathname]
  if (pathname.startsWith('/sites/')) return '站点详情'
  return '工作台'
}

function getActiveNavigation(pathname: string) {
  if (pathname === '/') return '/'
  return (
    navigation.find(
      (item) => item.to !== '/' && pathname.startsWith(item.to),
    )?.to ?? ''
  )
}

export function AdminLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [headerTitleTarget, setHeaderTitleTarget] =
    useState<HTMLDivElement | null>(null)
  const [headerActionsTarget, setHeaderActionsTarget] =
    useState<HTMLDivElement | null>(null)
  const [pathname, navigate] = useLocation()
  const title = usePageTitle()
  const admin = useAuthStore((state) => state.admin)
  const setAdmin = useAuthStore((state) => state.setAdmin)
  const logout = useAuthStore((state) => state.logout)

  const overviewQuery = useQuery({
    queryKey: queryKeys.overview('7d'),
    queryFn: () => adminApi.overview('7d'),
  })
  const meQuery = useQuery({
    queryKey: queryKeys.me,
    queryFn: adminApi.me,
    staleTime: 5 * 60_000,
  })

  useEffect(() => {
    if (meQuery.data) setAdmin(meQuery.data)
  }, [meQuery.data, setAdmin])

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  function handleBrandClick(event: ReactMouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    navigate('/')
  }

  const pendingComments = overviewQuery.data?.pendingComments ?? 0
  const displayName = admin?.nickname || admin?.email || '管理员'
  const activeNavigation = getActiveNavigation(pathname)
  const sidebarWidth = sidebarCollapsed ? 60 : 240

  const navItems = navigation.map((item) => ({
    itemKey: item.to,
    icon: <item.icon />,
    text: (
      <span className="marku-nav-label">
        <span>{item.name}</span>
        {item.to === '/comments' && pendingComments > 0 ? (
          <SemiBadge count={pendingComments} overflowCount={99} />
        ) : null}
      </span>
    ),
  }))

  return (
    <Layout className="marku-admin-shell">
      <Layout.Sider
        className="marku-admin-sider"
        style={{ width: sidebarWidth }}
        aria-label="后台侧栏"
      >
        <Nav
          className="marku-side-nav"
          aria-label="主导航"
          mode="vertical"
          items={navItems}
          selectedKeys={activeNavigation ? [activeNavigation] : []}
          isCollapsed={sidebarCollapsed}
          onCollapseChange={setSidebarCollapsed}
          header={{
            logo: <span className="marku-nav-logo">M</span>,
            text: (
              <span className="marku-nav-brand">
                <strong>Marku</strong>
                <small>Headless content platform</small>
              </span>
            ),
            link: '/',
            linkOptions: { onClick: handleBrandClick },
          }}
          footer={{
            collapseButton: true,
            collapseText: (collapsed) =>
              collapsed ? '展开导航' : '收起导航',
          }}
          onClick={({ itemKey }) => {
            if (itemKey) navigate(String(itemKey))
          }}
        />
      </Layout.Sider>

      <Layout className="marku-admin-workspace">
        <Layout.Header className="marku-admin-header">
          <div className="marku-header-leading">
            <Button
              className="marku-mobile-nav-trigger"
              theme="borderless"
              type="tertiary"
              icon={<IconMenu />}
              aria-label="打开导航"
              onClick={() => setMobileOpen(true)}
            />
            <div
              ref={setHeaderTitleTarget}
              className="marku-header-page-slot"
            />
            <div className="marku-header-title marku-header-fallback">
              <Typography.Text className="marku-header-eyebrow" type="tertiary">
                Workspace / Marku
              </Typography.Text>
              <Typography.Title heading={5} className="marku-header-heading">
                {title}
              </Typography.Title>
            </div>
            {pendingComments > 0 ? (
              <Link
                href="/comments?status=pending"
                className="marku-pending-link"
              >
                <Badge variant="warning">
                  <IconComment size="extra-small" />
                  {pendingComments} 条待审核
                </Badge>
              </Link>
            ) : null}
          </div>

          <div className="marku-header-actions">
            <div
              ref={setHeaderActionsTarget}
              className="marku-header-page-actions-slot"
            />
            <Tooltip content="评论、浏览量和点赞数据按站点完全隔离。">
              <Tag
                className="marku-api-badge"
                color={overviewQuery.isError ? 'red' : 'green'}
                size="small"
              >
                API {overviewQuery.isError ? '异常' : '正常'}
              </Tag>
            </Tooltip>
            <ThemeToggle />
            <Dropdown
              trigger="click"
              position="bottomRight"
              render={
                <Dropdown.Menu>
                  <Dropdown.Item disabled>
                    <span className="marku-user-menu-identity">
                      <strong>{displayName}</strong>
                      <small>{admin?.email}</small>
                    </span>
                  </Dropdown.Item>
                  <Dropdown.Divider />
                  <Dropdown.Item
                    icon={<IconSetting />}
                    onClick={() => navigate('/settings')}
                  >
                    账号设置
                  </Dropdown.Item>
                  <Dropdown.Item
                    icon={<IconExit />}
                    type="danger"
                    onClick={handleLogout}
                  >
                    退出登录
                  </Dropdown.Item>
                </Dropdown.Menu>
              }
            >
              <Button
                theme="borderless"
                type="tertiary"
                size="large"
                icon={<IconChevronDown />}
                iconPosition="right"
                aria-label="打开用户菜单"
              >
                <span className="marku-user-trigger-content">
                  <Avatar src={admin?.avatarUrl} name={displayName} />
                  <span className="marku-user-trigger-name">{displayName}</span>
                </span>
              </Button>
            </Dropdown>
          </div>
        </Layout.Header>

        <Layout.Content className="marku-admin-content">
          <PageHeaderProvider
            titleTarget={headerTitleTarget}
            actionsTarget={headerActionsTarget}
          >
            <div className="marku-content-container">{children}</div>
          </PageHeaderProvider>
        </Layout.Content>
      </Layout>

      <SideSheet
        className="marku-mobile-nav-sheet"
        visible={mobileOpen}
        placement="left"
        width={240}
        title="Marku"
        bodyStyle={{ padding: 0 }}
        onCancel={() => setMobileOpen(false)}
      >
        <Nav
          className="marku-side-nav"
          aria-label="移动端主导航"
          mode="vertical"
          items={navItems}
          selectedKeys={activeNavigation ? [activeNavigation] : []}
          onClick={({ itemKey }) => {
            if (itemKey) navigate(String(itemKey))
          }}
        />
      </SideSheet>
    </Layout>
  )
}

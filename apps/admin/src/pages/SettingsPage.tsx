import {
  IconDesktop,
  IconKey,
  IconMoon,
  IconShield,
  IconSun,
  IconTick,
  IconUser,
} from '@douyinfe/semi-icons'
import {
  Card,
  Col,
  Descriptions,
  Form,
  Row,
  Toast,
  Typography,
} from '@douyinfe/semi-ui'
import type { FormApi } from '@douyinfe/semi-ui/lib/es/form/interface'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { PageHeader } from '@/components/PageHeader'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { adminApi } from '@/lib/admin-api'
import { API_BASE_URL } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'
import { cn, extractErrorMessage, formatDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useThemeStore } from '@/stores/theme'

type ProfileForm = {
  username: string
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

const profileInitialValues: ProfileForm = {
  username: '',
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
}

export function SettingsPage() {
  const queryClient = useQueryClient()
  const admin = useAuthStore((state) => state.admin)
  const setAdmin = useAuthStore((state) => state.setAdmin)
  const theme = useThemeStore((state) => state.theme)
  const setTheme = useThemeStore((state) => state.setTheme)

  const meQuery = useQuery({
    queryKey: queryKeys.me,
    queryFn: adminApi.me,
    staleTime: 5 * 60_000,
  })

  const formApiRef = useRef<FormApi<ProfileForm> | null>(null)

  useEffect(() => {
    if (!meQuery.data) return
    setAdmin(meQuery.data)
    formApiRef.current?.setValues({
      username: meQuery.data.email,
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    })
  }, [meQuery.data, setAdmin])

  const profileMutation = useMutation({
    mutationFn: (values: ProfileForm) =>
      adminApi.updateProfile({
        currentPassword: values.currentPassword,
        username: values.username.trim(),
        newPassword: values.newPassword || undefined,
      }),
    onSuccess: (updated) => {
      setAdmin(updated)
      queryClient.setQueryData(queryKeys.me, updated)
      formApiRef.current?.reset()
      formApiRef.current?.setValues({
        username: updated.email,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      })
      Toast.success('账号信息已更新')
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const displayName = admin?.nickname || admin?.email || '管理员'

  return (
    <div className="marku-page-stack">
      <PageHeader
        eyebrow="Settings"
        title="账号与安全"
        description="查看管理员信息、切换界面主题并更新登录账号与密码。"
      />

      <div className="marku-settings-grid">
        <div className="marku-settings-column">
          <Card bodyStyle={{ padding: 24 }}>
            <div className="marku-section-heading">
              <IconUser />
              <Typography.Title heading={5}>管理员账号</Typography.Title>
            </div>
            <div className="marku-profile-card">
              <Avatar
                src={admin?.avatarUrl}
                name={displayName}
                className="marku-profile-avatar"
              />
              <div className="marku-profile-copy">
                <strong>{admin?.nickname || '管理员'}</strong>
                <span>{admin?.email}</span>
              </div>
              <Badge variant="success">
                {admin?.status === 'active' ? '正常' : '已停用'}
              </Badge>
            </div>
            <Descriptions
              className="marku-profile-descriptions"
              data={[
                { key: '账号 ID', value: `#${admin?.id ?? '—'}` },
                {
                  key: '最近登录',
                  value: formatDate(admin?.lastLoginAt, true),
                },
                { key: '创建时间', value: formatDate(admin?.createdAt) },
              ]}
            />
          </Card>

          <Card bodyStyle={{ padding: 24 }}>
            <div className="marku-section-heading">
              <IconDesktop />
              <Typography.Title heading={5}>界面主题</Typography.Title>
            </div>
            <div className="marku-theme-options">
              {(
                [
                  { value: 'light', label: '浅色模式', icon: IconSun },
                  { value: 'dark', label: '深色模式', icon: IconMoon },
                ] as const
              ).map((option) => {
                const Icon = option.icon
                const active = theme === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      'marku-theme-option',
                      active ? 'marku-theme-option-active' : '',
                    )}
                  >
                    <Icon size="large" />
                    <span>{option.label}</span>
                    {active ? <IconTick /> : null}
                  </button>
                )
              })}
            </div>
          </Card>
        </div>

        <div className="marku-settings-column">
          <Card bodyStyle={{ padding: 24 }}>
            <div className="marku-section-heading">
              <IconKey />
              <Typography.Title heading={5}>修改账号与密码</Typography.Title>
            </div>
            <Typography.Paragraph
              className="marku-section-description"
              type="tertiary"
            >
              修改登录账号或密码，均需要验证当前密码。新密码留空表示不修改。
            </Typography.Paragraph>

            <Form<ProfileForm>
              className="marku-settings-form"
              labelPosition="top"
              allowEmpty
              initValues={profileInitialValues}
              getFormApi={(api) => {
                formApiRef.current = api
              }}
              onSubmit={(values) => profileMutation.mutate(values)}
            >
              <Form.Input
                field="username"
                label="登录账号"
                type="text"
                autoComplete="username"
                transform={(value) =>
                  typeof value === 'string' ? value.trim() : value
                }
                rules={[
                  { required: true, message: '请输入账号' },
                  { max: 64, message: '账号最多 64 个字符' },
                ]}
              />
              <Form.Input
                field="currentPassword"
                label="当前密码"
                mode="password"
                autoComplete="current-password"
                rules={[{ required: true, message: '请输入当前密码' }]}
              />
              <Row gutter={16}>
                <Col xs={24} md={12}>
                  <Form.Input
                    field="newPassword"
                    label="新密码（可选）"
                    mode="password"
                    autoComplete="new-password"
                    validator={(value) => {
                      if (!value) return ''
                      if (value.length < 8) return '新密码至少 8 个字符'
                      if (value.length > 128) return '新密码最多 128 个字符'
                      return ''
                    }}
                  />
                </Col>
                <Col xs={24} md={12}>
                  <Form.Input
                    field="confirmPassword"
                    label="确认新密码（可选）"
                    mode="password"
                    autoComplete="new-password"
                    validator={(value, values) =>
                      value === values.newPassword
                        ? ''
                        : '两次输入的新密码不一致'
                    }
                  />
                </Col>
              </Row>
              <div className="marku-form-actions">
                <Button type="submit" loading={profileMutation.isPending}>
                  保存修改
                </Button>
              </div>
            </Form>
          </Card>

          <Card bodyStyle={{ padding: 24 }}>
            <div className="marku-section-heading">
              <IconShield />
              <Typography.Title heading={5}>会话与 API</Typography.Title>
            </div>
            <div className="marku-security-notes">
              <div>
                <strong>Token 存储</strong>
                <p>
                  JWT 存在当前标签页的 <code>sessionStorage</code>
                  ，关闭标签页或退出登录后清除。API 返回 <code>401</code>
                  时会自动清理会话并跳转登录。
                </p>
              </div>
              <div>
                <strong>API 地址</strong>
                <code className="marku-api-url">{API_BASE_URL}</code>
              </div>
              <div>
                <strong>生产建议</strong>
                <p>生产环境应使用 HTTPS，并通过反向代理限制管理端访问范围。</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

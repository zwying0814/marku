import {
  IconArrowRight,
  IconComment,
  IconGlobe,
  IconHistogram,
} from '@douyinfe/semi-icons'
import { Button, Card, Form, Toast, Typography } from '@douyinfe/semi-ui'
import { useMutation } from '@tanstack/react-query'
import { Redirect, useLocation, useSearchParams } from 'wouter'

import { ThemeToggle } from '@/components/ThemeToggle'
import { adminApi } from '@/lib/admin-api'
import { extractErrorMessage } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

type LoginForm = {
  email: string
  password: string
}

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/'
  if (value.startsWith('/login')) return '/'
  return value
}

const highlights = [
  {
    icon: IconGlobe,
    title: '多站点隔离',
    description: '每个博客拥有独立的 Site Key 与访问策略。',
  },
  {
    icon: IconComment,
    title: '评论审核流',
    description: '集中处理待审核评论、回复与批量操作。',
  },
  {
    icon: IconHistogram,
    title: '互动数据洞察',
    description: '跟踪浏览量、独立访客、点赞与热门页面。',
  },
]

export function LoginPage() {
  const [searchParams] = useSearchParams()
  const [, navigate] = useLocation()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const login = useAuthStore((state) => state.login)
  const nextPath = safeNextPath(searchParams.get('next'))

  const mutation = useMutation({
    mutationFn: (values: LoginForm) =>
      adminApi.login(values.email.trim(), values.password),
    onSuccess: (result) => {
      login(result)
      Toast.success(
        `欢迎回来，${result.admin.nickname || result.admin.email}`,
      )
      navigate(nextPath, { replace: true })
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  if (isAuthenticated) return <Redirect to={nextPath} replace />

  return (
    <div className="marku-login-page">
      <div className="marku-login-theme">
        <ThemeToggle />
      </div>

      <main className="marku-login-shell">
        <section className="marku-login-form-panel">
          <div className="marku-login-brand">
            <span className="marku-brand-mark">M</span>
            <span>
              <strong>Marku</strong>
              <small>Headless content platform</small>
            </span>
          </div>

          <Card
            className="marku-login-card"
            bodyStyle={{ padding: 32 }}
            shadows="always"
          >
            <Typography.Text className="marku-login-eyebrow">
              Admin Console
            </Typography.Text>
            <Typography.Title heading={2} className="marku-login-title">
              登录管理后台
            </Typography.Title>
            <Typography.Paragraph className="marku-login-description">
              使用管理员账号进入 Marku 工作台。
            </Typography.Paragraph>

            <Form<LoginForm>
              className="marku-login-form"
              labelPosition="top"
              allowEmpty
              initValues={{ email: '', password: '' }}
              onSubmit={(values) => mutation.mutate(values)}
            >
              <Form.Input
                field="email"
                label="账号"
                type="text"
                autoComplete="username"
                placeholder="admin"
                transform={(value) =>
                  typeof value === 'string' ? value.trim() : value
                }
                rules={[
                  { required: true, message: '请输入账号' },
                  { max: 64, message: '账号最多 64 个字符' },
                ]}
              />
              <Form.Input
                field="password"
                label="密码"
                mode="password"
                autoComplete="current-password"
                placeholder="输入管理员密码"
                rules={[{ required: true, message: '请输入密码' }]}
              />

              <Button
              htmlType="submit"
              size="large"
              theme="solid"
              type="primary"
              icon={<IconArrowRight />}
              iconPosition="right"
                block
                loading={mutation.isPending}
              >
                登录
              </Button>
            </Form>
          </Card>

          <Typography.Text className="marku-login-footnote" type="tertiary">
            Marku Admin v{__MARKU_VERSION__} · 数据由你的服务器独立托管
          </Typography.Text>
        </section>

        <aside className="marku-login-aside">
          <div className="marku-login-aside-glow" />
          <div className="marku-login-aside-copy">
            <Typography.Text className="marku-login-aside-kicker">
              CONTENT INFRASTRUCTURE
            </Typography.Text>
            <Typography.Title heading={1}>
              一个控制台，
              <br />
              管理所有博客互动。
            </Typography.Title>
            <Typography.Paragraph>
              面向静态博客的轻量后端，为站点、评论、浏览量与点赞提供统一管理体验。
            </Typography.Paragraph>
          </div>

          <div className="marku-login-highlights">
            {highlights.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title} className="marku-login-highlight">
                  <span>
                    <Icon size="large" />
                  </span>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.description}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </aside>
      </main>
    </div>
  )
}

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-hot-toast'
import { Redirect, useLocation, useSearchParams } from 'wouter'
import { z } from 'zod'

import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { FieldError, Input, Label } from '@/components/ui/form'
import { adminApi } from '@/lib/admin-api'
import { extractErrorMessage } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

const loginSchema = z.object({
  email: z.string().trim().min(1, '请输入账号').max(64, '账号最多 64 个字符'),
  password: z.string().min(1, '请输入密码'),
})

type LoginForm = z.infer<typeof loginSchema>

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/'
  if (value.startsWith('/login')) return '/'
  return value
}

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [searchParams] = useSearchParams()
  const [, navigate] = useLocation()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const login = useAuthStore((state) => state.login)
  const nextPath = safeNextPath(searchParams.get('next'))

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: LoginForm) =>
      adminApi.login(values.email, values.password),
    onSuccess: (result) => {
      login(result)
      toast.success(`欢迎回来，${result.admin.nickname || result.admin.email}`)
      navigate(nextPath, { replace: true })
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  })

  if (isAuthenticated) return <Redirect to={nextPath} replace />

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12 dark:bg-slate-950">
      <div className="absolute right-5 top-5">
        <ThemeToggle />
      </div>

      <main className="w-full max-w-sm animate-fade-in">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-slate-900 text-sm font-bold text-white dark:bg-white dark:text-slate-900">
            M
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-950 dark:text-white">
              Marku
            </p>
            <p className="text-[11px] text-slate-500">Headless blog API</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
            登录管理后台
          </h1>

          <form
            className="mt-6 space-y-5"
            onSubmit={handleSubmit((values) => mutation.mutate(values))}
            noValidate
          >
            <div>
              <Label htmlFor="email">账号</Label>
              <Input
                id="email"
                type="text"
                autoComplete="username"
                placeholder="admin"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div>
              <Label htmlFor="password">密码</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="输入管理员密码"
                  className="pr-11"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                <button
                  type="button"
                  className="absolute right-1 top-1 flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
              <FieldError message={errors.password?.message} />
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={mutation.isPending}
            >
              登录
              <ArrowRight className="size-4" />
            </Button>
          </form>
        </div>
      </main>
    </div>
  )
}

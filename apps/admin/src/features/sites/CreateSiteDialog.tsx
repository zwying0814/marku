import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  IconArrowLeft,
  IconArrowRight,
  IconGlobe,
  IconInfoCircle,
  IconRefresh,
  IconStar,
} from '@douyinfe/semi-icons'
import { Banner, Button, Form, Steps, Toast } from '@douyinfe/semi-ui'
import type { FormApi } from '@douyinfe/semi-ui/lib/es/form/interface'
import { useEffect, useRef, useState } from 'react'

import { Modal } from '@/components/ui/modal'
import { adminApi } from '@/lib/admin-api'
import { moderationMeta } from '@/lib/constants'
import { queryKeys } from '@/lib/query-keys'
import { extractErrorMessage, parseOrigins, slugify } from '@/lib/utils'
import type { SiteWithKey } from '@/types/api'

const originPattern = /^https?:\/\/[^\s/]+$/i

type CreateSiteForm = {
  name: string
  slug: string
  domain: string
  allowedOrigins: string
  commentModeration: 'pending' | 'approved'
}

const defaultValues: CreateSiteForm = {
  name: '',
  slug: '',
  domain: '',
  allowedOrigins: '',
  commentModeration: 'pending',
}

function trimValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : value
}

function validateOrigins(value: string) {
  for (const origin of parseOrigins(value ?? '')) {
    if (origin === '*') {
      return '不允许使用通配符 *；留空表示允许所有来源'
    }
    if (!originPattern.test(origin)) {
      return `来源 ${origin} 无效，请填写完整 origin，例如 https://blog.example.com`
    }
  }
  return ''
}

export function CreateSiteDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: (site: SiteWithKey) => void
}) {
  const [step, setStep] = useState<1 | 2>(1)
  const [slugTouched, setSlugTouched] = useState(false)
  const queryClient = useQueryClient()
  const formApiRef = useRef<FormApi<CreateSiteForm> | null>(null)

  useEffect(() => {
    if (open) return
    setStep(1)
    setSlugTouched(false)
    formApiRef.current?.reset()
  }, [open])

  const mutation = useMutation({
    mutationFn: (values: CreateSiteForm) =>
      adminApi.createSite({
        name: values.name.trim(),
        slug: values.slug.trim(),
        domain: values.domain.trim(),
        allowedOrigins: parseOrigins(values.allowedOrigins),
        commentModeration: values.commentModeration,
      }),
    onSuccess: async (site) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.siteList })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      Toast.success('站点创建成功')
      formApiRef.current?.reset()
      setStep(1)
      setSlugTouched(false)
      onCreated(site)
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  function goNext() {
    formApiRef.current
      ?.validate(['name', 'slug', 'domain'])
      .then(() => setStep(2))
      .catch(() => undefined)
  }

  function handleNameChange(value: string) {
    if (slugTouched) return
    formApiRef.current?.setValue('slug', slugify(value))
  }

  function regenerateSlug() {
    const next = slugify(formApiRef.current?.getValue('name') ?? '')
    setSlugTouched(false)
    formApiRef.current?.setValue('slug', next)
    if (!next) {
      Toast.info({
        content: '站点名称为中文时无法自动生成，请手动填写英文 Slug',
        icon: <IconInfoCircle />,
      })
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={step === 1 ? '创建站点' : '评论与来源'}
      description={
        step === 1
          ? '每个站点拥有独立的 Site Key，评论、浏览量和点赞互不影响。'
          : '配置允许调用公共 API 的浏览器来源，以及评论审核策略。'
      }
      size="lg"
      dismissible={!mutation.isPending}
      footer={
        step === 1 ? (
          <>
            <Button
              theme="outline"
              type="tertiary"
              onClick={onClose}
              disabled={mutation.isPending}
            >
              取消
            </Button>
            <Button
              theme="solid"
              type="primary"
              icon={<IconArrowRight />}
              iconPosition="right"
              onClick={goNext}
            >
              下一步
            </Button>
          </>
        ) : (
          <>
            <Button
              theme="outline"
              type="tertiary"
              icon={<IconArrowLeft />}
              onClick={() => setStep(1)}
              disabled={mutation.isPending}
            >
              上一步
            </Button>
            <Button
              theme="solid"
              type="primary"
              icon={<IconStar />}
              loading={mutation.isPending}
              onClick={() => formApiRef.current?.submitForm()}
            >
              创建并生成 Key
            </Button>
          </>
        )
      }
    >
      <Steps className="marku-steps" current={step} size="small">
        <Steps.Step title="基本信息" />
        <Steps.Step title="接入配置" />
      </Steps>

      <Form<CreateSiteForm>
        className="marku-dialog-form"
        labelPosition="top"
        allowEmpty
        initValues={defaultValues}
        getFormApi={(api) => {
          formApiRef.current = api
        }}
        onSubmit={(values) => mutation.mutate(values)}
      >
        {step === 1 ? (
          <>
            <Form.Input
              field="name"
              label="站点名称"
              placeholder="例如：我的技术博客"
              keepState
              transform={trimValue}
              rules={[
                { required: true, message: '请输入站点名称' },
                { max: 100, message: '站点名称最多 100 个字符' },
              ]}
              onChange={(value) => handleNameChange(value)}
            />
            <Form.Input
              field="slug"
              label="Slug"
              placeholder="my-tech-blog"
              className="marku-code-input"
              keepState
              transform={trimValue}
              rules={[
                { required: true, message: 'Slug 至少 2 个字符' },
                { min: 2, message: 'Slug 至少 2 个字符' },
                { max: 64, message: 'Slug 最多 64 个字符' },
                {
                  pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
                  message: '仅支持小写字母、数字和单个连字符',
                },
              ]}
              extraText="2–64 位小写字母、数字或连字符，用于区分站点，创建后不可修改。"
              onChange={() => setSlugTouched(true)}
              suffix={
                <Button
                  theme="borderless"
                  type="tertiary"
                  icon={<IconRefresh />}
                  aria-label="根据名称生成 Slug"
                  title="根据名称生成 Slug"
                  onClick={regenerateSlug}
                />
              }
            />
            <Form.Input
              field="domain"
              label="主域名（可选）"
              placeholder="blog.example.com"
              keepState
              transform={trimValue}
              rules={[{ max: 255, message: '域名最多 255 个字符' }]}
              extraText="仅用于后台识别，不会限制 API 请求来源。"
            />
            <Banner
              type="info"
              fullMode={false}
              closeIcon={null}
              icon={<IconGlobe />}
              description="创建后可继续添加管理员回复、轮换 Key、停用站点或删除站点。"
            />
          </>
        ) : (
          <>
            <Form.TextArea
              field="allowedOrigins"
              label="允许来源"
              rows={4}
              placeholder={'https://blog.example.com\nhttp://localhost:36583'}
              className="marku-code-input"
              keepState
              extraText="每行一个 origin；留空表示不限制来源。生产环境建议至少填写正式域名。"
              rules={[
                {
                  validator: (_rule, value: string) => {
                    const message = validateOrigins(value ?? '')
                    return message ? new Error(message) : true
                  },
                },
              ]}
            />
            <Form.RadioGroup
              field="commentModeration"
              label="评论审核模式"
              type="pureCard"
              direction="horizontal"
              keepState
              options={(['pending', 'approved'] as const).map((value) => ({
                label: moderationMeta[value].label,
                value,
                extra: moderationMeta[value].description,
              }))}
              rules={[{ required: true, message: '请选择评论审核模式' }]}
            />
          </>
        )}
      </Form>
    </Modal>
  )
}

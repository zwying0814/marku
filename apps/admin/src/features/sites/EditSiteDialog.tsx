import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Col, Form, Row, Toast } from '@douyinfe/semi-ui'
import type { FormApi } from '@douyinfe/semi-ui/lib/es/form/interface'
import { useEffect, useRef } from 'react'

import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { adminApi } from '@/lib/admin-api'
import { queryKeys } from '@/lib/query-keys'
import { extractErrorMessage, parseOrigins } from '@/lib/utils'
import type { Site } from '@/types/api'

type EditSiteForm = {
  name: string
  domain: string
  status: 'active' | 'disabled'
  allowedOrigins: string
  commentModeration: 'pending' | 'approved'
}

function trimValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : value
}

function toFormValues(site: Site): EditSiteForm {
  return {
    name: site.name,
    domain: site.domain ?? '',
    status: site.status,
    allowedOrigins: site.allowedOrigins.join('\n'),
    commentModeration: site.commentModeration,
  }
}

export function EditSiteDialog({
  site,
  open,
  onClose,
  onSaved,
}: {
  site: Site
  open: boolean
  onClose: () => void
  onSaved: (site: Site) => void
}) {
  const queryClient = useQueryClient()
  const formApiRef = useRef<FormApi<EditSiteForm> | null>(null)

  useEffect(() => {
    if (open) formApiRef.current?.setValues(toFormValues(site))
  }, [open, site])

  const mutation = useMutation({
    mutationFn: (values: EditSiteForm) =>
      adminApi.updateSite(site.id, {
        name: values.name.trim(),
        domain: values.domain.trim(),
        status: values.status,
        allowedOrigins: parseOrigins(values.allowedOrigins),
        commentModeration: values.commentModeration,
      }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.site(site.id), updated)
      await queryClient.invalidateQueries({ queryKey: queryKeys.siteList })
      await queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      Toast.success('站点设置已更新')
      onSaved(updated)
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="编辑站点"
      description="修改基础信息、运行状态和评论策略。Slug 创建后不可更改。"
      size="lg"
      dismissible={!mutation.isPending}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            取消
          </Button>
          <Button
            type="button"
            loading={mutation.isPending}
              onClick={() => formApiRef.current?.submitForm()}
          >
            保存修改
          </Button>
        </>
      }
    >
      <Form<EditSiteForm>
        className="marku-dialog-form"
        labelPosition="top"
        allowEmpty
        initValues={toFormValues(site)}
        getFormApi={(api) => {
          formApiRef.current = api
        }}
        onSubmit={(values) => mutation.mutate(values)}
      >
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Input
              field="name"
              label="站点名称"
              transform={trimValue}
              rules={[
                { required: true, message: '请输入站点名称' },
                { max: 100, message: '站点名称最多 100 个字符' },
              ]}
            />
          </Col>
          <Col xs={24} md={12}>
            <Form.Input
              field="domain"
              label="主域名"
              placeholder="blog.example.com"
              transform={trimValue}
              rules={[{ max: 255, message: '域名最多 255 个字符' }]}
            />
          </Col>
        </Row>

        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Select
              field="status"
              label="运行状态"
              style={{ width: '100%' }}
              optionList={[
                { label: '运行中', value: 'active' },
                { label: '已停用', value: 'disabled' },
              ]}
              extraText="停用后公共 API 将拒绝该站点的请求。"
            />
          </Col>
          <Col xs={24} md={12}>
            <Form.Select
              field="commentModeration"
              label="评论审核"
              style={{ width: '100%' }}
              optionList={[
                { label: '先审后发', value: 'pending' },
                { label: '自动公开', value: 'approved' },
              ]}
            />
          </Col>
        </Row>

        <Form.TextArea
          field="allowedOrigins"
          label="允许来源"
          rows={4}
          className="marku-code-input"
          placeholder={'https://blog.example.com\nhttp://localhost:36583'}
          extraText="每行一个 origin；留空表示不限制来源。"
        />
      </Form>
    </Modal>
  )
}

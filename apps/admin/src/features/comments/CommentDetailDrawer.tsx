import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  IconClose,
  IconCopy,
  IconDelete,
  IconLink,
  IconMail,
  IconSend,
  IconShield,
  IconTick,
} from '@douyinfe/semi-icons'
import { Form, Toast } from '@douyinfe/semi-ui'
import type { FormApi } from '@douyinfe/semi-ui/lib/es/form/interface'
import { useRef } from 'react'

import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Drawer } from '@/components/ui/drawer'
import { adminApi } from '@/lib/admin-api'
import { commentStatusMeta } from '@/lib/constants'
import { parseUserAgent } from '@/lib/user-agent'
import { extractErrorMessage, formatDate } from '@/lib/utils'
import type { AdminComment, CommentStatus } from '@/types/api'

type ReplyForm = {
  content: string
}

export function CommentDetailDrawer({
  comment,
  onClose,
  onUpdated,
  onDelete,
}: {
  comment: AdminComment | null
  onClose: () => void
  onUpdated: (comment: AdminComment) => void
  onDelete: (comment: AdminComment) => void
}) {
  const queryClient = useQueryClient()
  const formApiRef = useRef<FormApi<ReplyForm> | null>(null)

  async function invalidateCommentData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'comments'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] }),
    ])
  }

  const statusMutation = useMutation({
    mutationFn: (status: CommentStatus) => {
      if (!comment) throw new Error('评论不存在')
      return adminApi.updateComment(comment.id, status)
    },
    onSuccess: async (updated) => {
      onUpdated(updated)
      await invalidateCommentData()
      Toast.success(`评论已标记为${commentStatusMeta[updated.status].label}`)
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const replyMutation = useMutation({
    mutationFn: (content: string) => {
      if (!comment) throw new Error('评论不存在')
      return adminApi.replyComment(comment.id, content)
    },
    onSuccess: async () => {
      formApiRef.current?.reset()
      await invalidateCommentData()
      Toast.success('回复已发布')
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const busy = statusMutation.isPending || replyMutation.isPending
  const parsedUserAgent = comment ? parseUserAgent(comment.userAgent) : null
  const userAgentBadges = parsedUserAgent
    ? [
        [parsedUserAgent.browser, parsedUserAgent.browserVersion]
          .filter(Boolean)
          .join(' '),
        [parsedUserAgent.os, parsedUserAgent.osVersion]
          .filter(Boolean)
          .join(' '),
      ].filter(Boolean)
    : []

  return (
    <Drawer
      open={Boolean(comment)}
      onClose={onClose}
      title="评论详情"
      description={comment ? `#${comment.id} · ${comment.path}` : undefined}
      footer={
        comment ? (
          <div className="marku-detail-actions">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || comment.status === 'approved'}
              onClick={() => statusMutation.mutate('approved')}
            >
              <IconTick size="small" />
              通过
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || comment.status === 'rejected'}
              onClick={() => statusMutation.mutate('rejected')}
            >
              <IconClose size="small" />
              拒绝
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || comment.status === 'spam'}
              onClick={() => statusMutation.mutate('spam')}
            >
              <IconShield size="small" />
              垃圾
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              className="marku-action-end"
              disabled={busy}
              onClick={() => onDelete(comment)}
            >
              <IconDelete size="small" />
              删除
            </Button>
          </div>
        ) : null
      }
    >
      {comment ? (
        <div className="marku-comment-detail">
          <div className="marku-comment-badges">
            <Badge variant={commentStatusMeta[comment.status].variant}>
              {commentStatusMeta[comment.status].label}
            </Badge>
            {comment.badgeName ? (
              <Badge variant="info">{comment.badgeName}</Badge>
            ) : comment.isAdmin ? (
              <Badge variant="info">管理员回复</Badge>
            ) : null}
            {comment.parentId ? (
              <Badge variant="outline">回复 #{comment.parentId}</Badge>
            ) : null}
          </div>

          <div className="marku-comment-content">
            <p className="marku-comment-content-text">
              {comment.content}
            </p>
          </div>

          <div className="marku-comment-info-grid">
            <div className="marku-comment-info-card">
              <p className="marku-detail-kicker">
                作者
              </p>
              <div className="marku-comment-author">
                <Avatar
                  src={comment.avatarUrl}
                  name={comment.authorName}
                  className="marku-comment-author-avatar"
                />
                <div className="marku-comment-author-copy">
                  <p className="marku-comment-detail-author-name">
                    {comment.authorName}
                  </p>
                  {comment.authorEmail ? (
                    <p className="marku-comment-author-email">
                      <IconMail size="extra-small" />
                      {comment.authorEmail}
                    </p>
                  ) : null}
                </div>
              </div>
              {comment.authorWebsite ? (
                <a
                  href={comment.authorWebsite}
                  target="_blank"
                  rel="noreferrer"
                  className="marku-comment-website"
                >
                  访问网站
                  <IconLink size="extra-small" />
                </a>
              ) : null}
            </div>

            <div className="marku-comment-info-card">
              <p className="marku-detail-kicker">
                来源
              </p>
              <p className="marku-code-text marku-comment-source">
                {comment.path}
              </p>
              <p className="marku-comment-timestamp">
                {formatDate(comment.createdAt, true)}
              </p>
            </div>
          </div>

          <dl className="marku-comment-detail-list">
            <div className="marku-detail-row">
              <dt className="marku-detail-term">
                IP 哈希
              </dt>
              <dd className="marku-detail-value marku-detail-value-inline">
                <span className="marku-code-text marku-ip-hash">
                  {comment.ipHash || '未记录'}
                </span>
                {comment.ipHash ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="复制 IP 哈希"
                    onClick={() => {
                      navigator.clipboard
                        .writeText(comment.ipHash)
                        .then(() => Toast.success('已复制'))
                        .catch(() => Toast.error('复制失败'))
                    }}
                  >
                    <IconCopy size="small" />
                  </Button>
                ) : null}
              </dd>
            </div>
            <div className="marku-detail-row">
              <dt className="marku-detail-term">
                IP 属地
              </dt>
              <dd className="marku-detail-value">
                {comment.ipRegion || '未记录'}
              </dd>
            </div>
            <div className="marku-detail-row">
              <dt className="marku-detail-term">
                更新时间
              </dt>
              <dd className="marku-detail-value">
                {formatDate(comment.updatedAt, true)}
              </dd>
            </div>
            <div className="marku-detail-row">
              <dt className="marku-detail-term">
                User Agent
              </dt>
              <dd className="marku-detail-value marku-user-agent">
                {userAgentBadges.length > 0 ? (
                  <div className="marku-user-agent-badges">
                    {userAgentBadges.map((label) => (
                      <Badge key={label} variant="outline">
                        {label}
                      </Badge>
                    ))}
                  </div>
                ) : null}
                <span
                  className="marku-code-text marku-user-agent-value"
                  title={comment.userAgent}
                >
                  {comment.userAgent || '未记录'}
                </span>
              </dd>
            </div>
          </dl>

          <Form<ReplyForm>
            key={comment.id}
            className="marku-reply-form"
            allowEmpty
            initValues={{ content: '' }}
            getFormApi={(api) => {
              formApiRef.current = api
            }}
            onSubmit={({ content }) =>
              replyMutation.mutate(content.trim())
            }
          >
            <div className="marku-reply-panel">
              <div className="marku-reply-heading">
                <IconSend />
                <p className="marku-reply-title">
                  管理员回复
                </p>
              </div>
              <Form.TextArea
                field="content"
                noLabel
                rows={3}
                placeholder="以管理员身份回复这条评论…"
                maxLength={2000}
                transform={(value) =>
                  typeof value === 'string' ? value.trim() : value
                }
                rules={[
                  { required: true, message: '请输入回复内容' },
                  { max: 2000, message: '回复最多 2000 个字符' },
                ]}
              />
              <div className="marku-reply-actions">
                <Button
                  type="submit"
                  size="sm"
                  loading={replyMutation.isPending}
                >
                  发布回复
                </Button>
              </div>
            </div>
          </Form>
        </div>
      ) : null}
    </Drawer>
  )
}

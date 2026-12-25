import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  IconChevronRight,
  IconClose,
  IconComment,
  IconEyeOpened,
  IconRefresh,
  IconSearch,
  IconShield,
  IconTick,
  IconDelete,
} from '@douyinfe/semi-icons'
import {
  Card,
  Checkbox,
  DatePicker,
  Input,
  Select,
  Space,
  Table,
  Toast,
  Typography,
} from '@douyinfe/semi-ui'
import type { ColumnProps } from '@douyinfe/semi-ui/lib/es/table'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'wouter'

import { PageHeader } from '@/components/PageHeader'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { Pagination } from '@/components/ui/pagination'
import { TableSkeleton } from '@/components/ui/skeleton'
import { CommentDetailDrawer } from '@/features/comments/CommentDetailDrawer'
import { adminApi } from '@/lib/admin-api'
import { commentStatusMeta } from '@/lib/constants'
import { queryKeys } from '@/lib/query-keys'
import {
  cn,
  extractErrorMessage,
  formatRelativeTime,
  truncate,
} from '@/lib/utils'
import type { AdminComment, CommentFilters, CommentStatus } from '@/types/api'

const PAGE_SIZE = 20
const statusValues: CommentStatus[] = [
  'pending',
  'approved',
  'rejected',
  'spam',
]

function readStatus(value: string | null): CommentStatus | '' {
  return statusValues.includes(value as CommentStatus)
    ? (value as CommentStatus)
    : ''
}

function formatDateValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function CommentsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const [q, setQ] = useState('')
  const [path, setPath] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [detail, setDetail] = useState<AdminComment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminComment | null>(null)
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false)
  const deferredQ = useDeferredValue(q.trim())
  const deferredPath = useDeferredValue(path.trim())
  const status = readStatus(searchParams.get('status'))
  const requestedSiteId = Number(searchParams.get('siteId')) || 0

  const sitesQuery = useQuery({
    queryKey: queryKeys.sites({ page: 1, pageSize: 100 }),
    queryFn: () => adminApi.listSites({ page: 1, pageSize: 100 }),
  })
  const overviewQuery = useQuery({
    queryKey: queryKeys.overview('7d'),
    queryFn: () => adminApi.overview('7d'),
  })

  const sites = sitesQuery.data?.items ?? []
  const selectedSite =
    sites.find((site) => site.id === requestedSiteId) ?? sites[0]
  const siteId = selectedSite?.id ?? 0

  useEffect(() => {
    if (siteId && requestedSiteId !== siteId) {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.set('siteId', String(siteId))
          return next
        },
        { replace: true },
      )
    }
  }, [siteId, requestedSiteId, setSearchParams])

  const filters = useMemo<CommentFilters>(
    () => ({
      status,
      path: deferredPath,
      q: deferredQ,
      from,
      to,
      page,
      pageSize: PAGE_SIZE,
      sort: 'desc',
    }),
    [status, deferredPath, deferredQ, from, to, page],
  )

  const commentsQuery = useQuery({
    queryKey: queryKeys.comments(siteId, filters),
    queryFn: () => adminApi.listComments(siteId, filters),
    enabled: Boolean(siteId),
    placeholderData: keepPreviousData,
  })

  useEffect(() => {
    setPage(1)
  }, [siteId, status, deferredQ, deferredPath, from, to])

  useEffect(() => {
    setSelectedIds(new Set())
  }, [siteId, status, deferredQ, deferredPath, from, to, page])

  useEffect(() => {
    setDetail(null)
  }, [siteId])

  const comments = commentsQuery.data?.items ?? []
  const total = commentsQuery.data?.total ?? 0
  const hasFilters = Boolean(status || deferredPath || deferredQ || from || to)

  async function invalidateComments() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'comments'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] }),
    ])
  }

  const quickUpdateMutation = useMutation({
    mutationFn: ({
      id,
      nextStatus,
    }: {
      id: number
      nextStatus: CommentStatus
    }) => adminApi.updateComment(id, nextStatus),
    onSuccess: async (updated) => {
      await invalidateComments()
      setDetail((current) => (current?.id === updated.id ? updated : current))
      Toast.success(`评论已${commentStatusMeta[updated.status].label}`)
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteComment(id),
    onSuccess: async () => {
      await invalidateComments()
      if (detail && deleteTarget?.id === detail.id) setDetail(null)
      setDeleteTarget(null)
      Toast.success('评论已删除')
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const bulkMutation = useMutation({
    mutationFn: (action: 'approve' | 'reject' | 'spam' | 'delete') =>
      adminApi.bulkComments(siteId, Array.from(selectedIds), action),
    onSuccess: async (result, action) => {
      await invalidateComments()
      setSelectedIds(new Set())
      setBulkDeleteOpen(false)
      Toast.success(
        action === 'delete'
          ? `已删除 ${result.updated} 条评论`
          : `已处理 ${result.updated} 条评论`,
      )
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  function setStatusFilter(nextStatus: CommentStatus | '') {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (nextStatus) next.set('status', nextStatus)
      else next.delete('status')
      if (siteId) next.set('siteId', String(siteId))
      return next
    })
    setPage(1)
  }

  function setSiteFilter(nextSiteId: number) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('siteId', String(nextSiteId))
      if (status) next.set('status', status)
      return next
    })
    setPage(1)
  }

  function clearFilters() {
    setQ('')
    setPath('')
    setFrom('')
    setTo('')
    setPage(1)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('status')
      return next
    })
  }

  function toggleSelected(id: number) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const columns: ColumnProps<AdminComment>[] = [
    {
      title: '评论',
      dataIndex: 'authorName',
      width: 380,
      render: (_, comment) => (
        <div className="marku-comment-author-cell">
          <Avatar src={comment.avatarUrl} name={comment.authorName} />
          <div className="marku-comment-author-info">
            <div className="marku-comment-author-line">
              <span className="marku-comment-author-name">
                {comment.authorName}
              </span>
              {comment.badgeName ? (
                <Badge variant="info">{comment.badgeName}</Badge>
              ) : null}
              {comment.ipRegion ? (
                <Badge variant="outline" className="marku-badge-fixed">
                  {comment.ipRegion}
                </Badge>
              ) : null}
            </div>
            <p className="marku-comment-excerpt">
              {truncate(comment.content, 100)}
            </p>
          </div>
        </div>
      ),
    },
    {
      title: '页面',
      dataIndex: 'path',
      width: 200,
      render: (_, comment) => (
        <span
          className="marku-code-text marku-comment-path"
          title={comment.path}
        >
          {comment.path}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      render: (_, comment) => (
        <Badge variant={commentStatusMeta[comment.status].variant}>
          {commentStatusMeta[comment.status].label}
        </Badge>
      ),
    },
    {
      title: '时间',
      dataIndex: 'createdAt',
      width: 120,
      render: (_, comment) => (
        <Typography.Text type="tertiary" size="small">
          {formatRelativeTime(comment.createdAt)}
        </Typography.Text>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      align: 'right',
      onCell: () => ({
        onClick: (event) => event.stopPropagation(),
      }),
      render: (_, comment) => (
        <Space spacing={4}>
          {comment.status !== 'approved' ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label="通过评论"
              title="通过"
              disabled={quickUpdateMutation.isPending}
              onClick={() =>
                quickUpdateMutation.mutate({
                  id: comment.id,
                  nextStatus: 'approved',
                })
              }
            >
              <IconTick />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            aria-label="查看评论详情"
            title="查看详情"
            onClick={() => setDetail(comment)}
          >
            <IconEyeOpened />
          </Button>
        </Space>
      ),
    },
  ]

  if (sitesQuery.isPending) {
    return (
      <div className="marku-page-stack">
        <div className="marku-loading-header" />
        <Card bodyStyle={{ padding: 0 }}>
          <TableSkeleton rows={8} />
        </Card>
      </div>
    )
  }

  if (sitesQuery.isError) {
    return (
      <Card bodyStyle={{ padding: 0 }}>
        <ErrorState
          error={sitesQuery.error}
          onRetry={() => sitesQuery.refetch()}
        />
      </Card>
    )
  }

  return (
    <div className="marku-page-stack">
      <PageHeader
        eyebrow="Comments"
        title="评论管理"
        description="审核、回复与批量处理各站点的读者评论。"
        actions={
          <>
            {(overviewQuery.data?.pendingComments ?? 0) > 0 ? (
              <Button
                variant="outline"
                onClick={() => setStatusFilter('pending')}
              >
                <IconComment size="small" />
                {overviewQuery.data?.pendingComments} 条待审核
              </Button>
            ) : null}
          </>
        }
      />

      {!selectedSite ? (
        <Card bodyStyle={{ padding: 0 }}>
          <EmptyState
            icon={IconComment}
            title="还没有可管理的站点"
            description="创建站点并接入评论后，评论会汇总在这里。"
            action={
              <Link
                to="/sites?create=1"
                className="marku-link-button"
              >
                创建站点
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <Card bodyStyle={{ padding: 16 }}>
            <div className="marku-comment-filters">
              <div className="marku-comment-filter marku-comment-filter-site">
                <Typography.Text strong className="marku-filter-label">
                  站点
                </Typography.Text>
                <Select
                  id="comment-site"
                  aria-label="站点"
                  style={{ width: '100%' }}
                  value={siteId}
                  optionList={sites.map((site) => ({
                    label: site.name,
                    value: site.id,
                  }))}
                  onChange={(value) => setSiteFilter(Number(value))}
                />
              </div>
              <div className="marku-comment-filter marku-comment-filter-status">
                <Typography.Text strong className="marku-filter-label">
                  状态
                </Typography.Text>
                <Select
                  id="comment-status"
                  aria-label="状态"
                  style={{ width: '100%' }}
                  value={status}
                  optionList={[
                    { label: '全部状态', value: '' },
                    ...statusValues.map((value) => ({
                      label: commentStatusMeta[value].label,
                      value,
                    })),
                  ]}
                  onChange={(value) =>
                    setStatusFilter(value as CommentStatus | '')
                  }
                />
              </div>
              <div className="marku-comment-filter marku-comment-filter-path">
                <Typography.Text strong className="marku-filter-label">
                  页面路径
                </Typography.Text>
                <Input
                  id="comment-path"
                  aria-label="页面路径"
                  value={path}
                  onChange={(value) => setPath(value)}
                  placeholder="/posts/hello"
                  className="marku-code-input"
                />
              </div>
              <div className="marku-comment-filter marku-comment-filter-query">
                <Typography.Text strong className="marku-filter-label">
                  关键词
                </Typography.Text>
                <Input
                  id="comment-search"
                  aria-label="关键词"
                  value={q}
                  prefix={<IconSearch />}
                  onChange={(value) => setQ(value)}
                  placeholder="作者、邮箱或内容"
                />
              </div>

              <div className="marku-comment-filter marku-comment-filter-from">
                <Typography.Text
                  id="comment-from-label"
                  strong
                  className="marku-filter-label"
                >
                  开始日期
                </Typography.Text>
                <DatePicker
                  aria-labelledby="comment-from-label"
                  format="yyyy-MM-dd"
                  value={from}
                  disabledDate={
                    to
                      ? (date) => Boolean(date && formatDateValue(date) > to)
                      : undefined
                  }
                  onChange={(_, value) =>
                    setFrom(typeof value === 'string' ? value : '')
                  }
                />
              </div>
              <div className="marku-comment-filter marku-comment-filter-to">
                <Typography.Text
                  id="comment-to-label"
                  strong
                  className="marku-filter-label"
                >
                  结束日期
                </Typography.Text>
                <DatePicker
                  aria-labelledby="comment-to-label"
                  format="yyyy-MM-dd"
                  value={to}
                  disabledDate={
                    from
                      ? (date) =>
                          Boolean(date && formatDateValue(date) < from)
                      : undefined
                  }
                  onChange={(_, value) =>
                    setTo(typeof value === 'string' ? value : '')
                  }
                />
              </div>
              <div className="marku-comment-filter marku-comment-filter-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearFilters}
                  disabled={!hasFilters}
                  block
                >
                  <IconRefresh size="small" />
                  重置筛选
                </Button>
              </div>
            </div>
          </Card>

          {selectedIds.size > 0 ? (
            <div className="marku-bulk-bar">
              <Typography.Text strong>
                已选择 {selectedIds.size} 条
              </Typography.Text>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={
                  bulkMutation.isPending && bulkMutation.variables === 'approve'
                }
                onClick={() => bulkMutation.mutate('approve')}
              >
                <IconTick size="small" />
                批量通过
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={
                  bulkMutation.isPending && bulkMutation.variables === 'reject'
                }
                onClick={() => bulkMutation.mutate('reject')}
              >
                <IconClose size="small" />
                批量拒绝
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={
                  bulkMutation.isPending && bulkMutation.variables === 'spam'
                }
                onClick={() => bulkMutation.mutate('spam')}
              >
                <IconShield size="small" />
                标记垃圾
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                className="marku-action-end"
                onClick={() => setBulkDeleteOpen(true)}
              >
                <IconDelete size="small" />
                批量删除
              </Button>
            </div>
          ) : null}

          <Card bodyStyle={{ padding: 0 }}>
            <div className="marku-panel-header marku-panel-header-compact">
              <Typography.Text type="secondary" size="small">
                共 {total} 条评论
              </Typography.Text>
              <Typography.Text
                className="marku-desktop-hint"
                type="tertiary"
                size="small"
              >
                点击行查看完整内容与回复
              </Typography.Text>
            </div>

            {commentsQuery.isPending ? (
              <TableSkeleton rows={8} />
            ) : commentsQuery.isError ? (
              <ErrorState
                error={commentsQuery.error}
                onRetry={() => commentsQuery.refetch()}
              />
            ) : comments.length === 0 ? (
              <EmptyState
                icon={hasFilters ? IconSearch : IconComment}
                title={hasFilters ? '没有匹配的评论' : '暂无评论'}
                description={
                  hasFilters
                    ? '尝试调整站点、状态或时间范围。'
                    : '博客接入评论接口后，新评论会显示在这里。'
                }
                action={
                  hasFilters ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={clearFilters}
                    >
                      清空筛选
                    </Button>
                  ) : null
                }
              />
            ) : (
              <>
                <div className="marku-table-desktop">
                  <Table<AdminComment>
                    columns={columns}
                    dataSource={comments}
                    rowKey="id"
                    pagination={false}
                    size="middle"
                    rowSelection={{
                      selectedRowKeys: Array.from(selectedIds),
                      width: 48,
                      getCheckboxProps: (comment) => ({
                        'aria-label': `选择 ${comment.authorName} 的评论`,
                      }),
                      onCell: () => ({
                        onClick: (event) => event.stopPropagation(),
                      }),
                      onChange: (selectedRowKeys) =>
                        setSelectedIds(
                          new Set((selectedRowKeys ?? []).map(Number)),
                        ),
                    }}
                    onRow={(comment) => ({
                      tabIndex: 0,
                      onClick: () => {
                        if (comment) setDetail(comment)
                      },
                      onKeyDown: (event) => {
                        if (
                          comment &&
                          event.target === event.currentTarget &&
                          (event.key === 'Enter' || event.key === ' ')
                        ) {
                          event.preventDefault()
                          setDetail(comment)
                        }
                      },
                    })}
                  />
                </div>

                <div className="marku-comment-card-list">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className={cn(
                        'marku-comment-card',
                        selectedIds.has(comment.id) &&
                          'marku-comment-card-selected',
                      )}
                    >
                      <div className="marku-comment-card-row">
                        <Checkbox
                          checked={selectedIds.has(comment.id)}
                          onChange={() => toggleSelected(comment.id)}
                          aria-label={`选择 ${comment.authorName} 的评论`}
                          className="marku-comment-checkbox"
                        />
                        <Avatar
                          src={comment.avatarUrl}
                          name={comment.authorName}
                        />
                        <button
                          type="button"
                          className="marku-comment-card-button"
                          onClick={() => setDetail(comment)}
                        >
                          <div className="marku-comment-card-head">
                            <span className="marku-comment-author-name">
                              {comment.authorName}
                            </span>
                            <Badge
                              variant={
                                commentStatusMeta[comment.status].variant
                              }
                            >
                              {commentStatusMeta[comment.status].label}
                            </Badge>
                          </div>
                          <p className="marku-comment-excerpt">
                            {truncate(comment.content, 120)}
                          </p>
                          <div className="marku-comment-card-meta">
                            <p className="marku-code-text marku-comment-card-path">
                              {comment.path}
                            </p>
                            {comment.ipRegion ? (
                              <Badge
                                variant="outline"
                                className="marku-badge-fixed"
                              >
                                {comment.ipRegion}
                              </Badge>
                            ) : null}
                          </div>
                        </button>
                        <IconChevronRight className="marku-comment-card-chevron" />
                      </div>
                    </div>
                  ))}
                </div>

                <Pagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={total}
                  onPageChange={setPage}
                />
              </>
            )}
          </Card>
        </>
      )}

      <CommentDetailDrawer
        comment={detail}
        onClose={() => setDetail(null)}
        onUpdated={setDetail}
        onDelete={(comment) => setDeleteTarget(comment)}
      />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id)
        }}
        loading={deleteMutation.isPending}
        title="删除这条评论？"
        description={`将永久删除 ${deleteTarget?.authorName ?? ''} 的评论及其在列表中的记录。此操作不可撤销。`}
        confirmLabel="删除评论"
      />
      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() => bulkMutation.mutate('delete')}
        loading={bulkMutation.isPending && bulkMutation.variables === 'delete'}
        title={`批量删除 ${selectedIds.size} 条评论？`}
        description="所选评论将被永久删除，此操作不可撤销。"
        confirmLabel="批量删除"
      />
    </div>
  )
}

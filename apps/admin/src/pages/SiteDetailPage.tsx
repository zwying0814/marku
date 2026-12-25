import {
  IconActivity,
  IconArrowLeft,
  IconComment,
  IconDelete,
  IconEdit,
  IconEyeOpened,
  IconGlobe,
  IconHistogram,
  IconKey,
  IconLikeHeart,
  IconPause,
  IconPlay,
  IconRefresh,
  IconShield,
} from '@douyinfe/semi-icons'
import {
  Banner,
  Button,
  Card,
  Descriptions,
  List,
  Space,
  Toast,
  Typography,
} from '@douyinfe/semi-ui'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useParams } from 'wouter'

import { StatCard } from '@/components/StatCard'
import { TrendChart } from '@/components/TrendChart'
import { Badge } from '@/components/ui/badge'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ErrorState } from '@/components/ui/error-state'
import { RangeSwitcher } from '@/components/ui/range-switcher'
import { Skeleton } from '@/components/ui/skeleton'
import { EditSiteDialog } from '@/features/sites/EditSiteDialog'
import { IntegrationSnippets } from '@/features/sites/IntegrationSnippets'
import { SiteKeyDialog } from '@/features/sites/SiteKeyDialog'
import { adminApi } from '@/lib/admin-api'
import { moderationMeta, siteStatusMeta } from '@/lib/constants'
import { queryKeys } from '@/lib/query-keys'
import {
  extractErrorMessage,
  formatCompact,
  formatDate,
  formatNumber,
} from '@/lib/utils'
import type { RangeKey, SiteWithKey } from '@/types/api'

export function SiteDetailPage() {
  const params = useParams<{ siteId: string }>()
  const siteId = Number(params.siteId)
  const validId = Number.isInteger(siteId) && siteId > 0
  const [, navigate] = useLocation()
  const queryClient = useQueryClient()
  const [range, setRange] = useState<RangeKey>('7d')
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [rotateOpen, setRotateOpen] = useState(false)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [keySite, setKeySite] = useState<SiteWithKey | null>(null)

  const siteQuery = useQuery({
    queryKey: queryKeys.site(siteId),
    queryFn: () => adminApi.getSite(siteId),
    enabled: validId,
  })
  const statsQuery = useQuery({
    queryKey: queryKeys.siteStats(siteId, range),
    queryFn: () => adminApi.siteStats(siteId, range, 8),
    enabled: validId,
  })
  const likesQuery = useQuery({
    queryKey: queryKeys.siteLikes(siteId, range),
    queryFn: () => adminApi.siteLikes(siteId, range, 8),
    enabled: validId,
  })
  const pendingQuery = useQuery({
    queryKey: queryKeys.comments(siteId, {
      status: 'pending',
      page: 1,
      pageSize: 1,
    }),
    queryFn: () =>
      adminApi.listComments(siteId, {
        status: 'pending',
        page: 1,
        pageSize: 1,
      }),
    enabled: validId,
  })

  const invalidateSite = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.site(siteId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.siteList }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] }),
    ])
  }

  const toggleStatusMutation = useMutation({
    mutationFn: (status: 'active' | 'disabled') =>
      adminApi.updateSite(siteId, { status }),
    onSuccess: async (site) => {
      queryClient.setQueryData(queryKeys.site(siteId), site)
      await invalidateSite()
      Toast.success(site.status === 'active' ? '站点已启用' : '站点已停用')
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: () => adminApi.deleteSite(siteId),
    onSuccess: async () => {
      await invalidateSite()
      Toast.success('站点已删除')
      navigate('/sites', { replace: true })
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const rotateMutation = useMutation({
    mutationFn: () => adminApi.rotateSiteKey(siteId),
    onSuccess: async (site) => {
      queryClient.setQueryData(queryKeys.site(siteId), site)
      await invalidateSite()
      setRotateOpen(false)
      setKeySite(site)
      Toast.success('Site Key 已轮换，旧 Key 已立即失效')
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  const revokeMutation = useMutation({
    mutationFn: () => adminApi.revokeSiteKey(siteId),
    onSuccess: async () => {
      await invalidateSite()
      setRevokeOpen(false)
      Toast.success('Site Key 已吊销')
    },
    onError: (error) => Toast.error(extractErrorMessage(error)),
  })

  if (!validId) {
    return (
      <Card bodyStyle={{ padding: 0 }}>
        <ErrorState error={new Error('无效的站点 ID')} />
      </Card>
    )
  }

  if (siteQuery.isPending) {
    return (
      <div className="marku-page-stack">
        <Skeleton className="marku-skeleton-hero" />
        <div className="marku-stat-grid">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="marku-stat-skeleton" />
          ))}
        </div>
        <Skeleton className="marku-skeleton-chart-sm" />
      </div>
    )
  }

  if (siteQuery.isError) {
    return (
      <div className="marku-page-stack">
        <Link to="/sites" className="marku-back-link">
          <IconArrowLeft size="small" />
          返回站点列表
        </Link>
        <Card bodyStyle={{ padding: 0 }}>
          <ErrorState
            error={siteQuery.error}
            onRetry={() => siteQuery.refetch()}
          />
        </Card>
      </div>
    )
  }

  const site = siteQuery.data
  const stats = statsQuery.data
  const likes = likesQuery.data
  const likeByDate = new Map(likes?.trend.map((point) => [point.date, point]))
  const trendData =
    stats?.trend.map((point) => ({
      date: point.date,
      views: Number(point.views),
      uniqueViews: Number(point.uniqueViews),
      likes: Number(likeByDate.get(point.date)?.likes ?? 0),
    })) ?? []
  const StatusIcon = site.status === 'active' ? IconPause : IconPlay

  return (
    <div className="marku-page-stack">
      <Link to="/sites" className="marku-back-link">
        <IconArrowLeft size="small" />
        返回站点列表
      </Link>

      <header className="marku-detail-header">
        <div className="marku-detail-heading">
          <span className="marku-detail-icon">
            <IconGlobe size="large" />
          </span>
          <div className="marku-detail-copy">
            <div className="marku-detail-title-row">
              <Typography.Title heading={2} className="marku-detail-title">
                {site.name}
              </Typography.Title>
              <Badge variant={siteStatusMeta[site.status].variant}>
                {siteStatusMeta[site.status].label}
              </Badge>
            </div>
            <span className="marku-detail-slug">
              {site.domain || '未填写主域名'} · /{site.slug}
            </span>
          </div>
        </div>
        <div className="marku-detail-actions">
          <Button
            theme="outline"
            type="tertiary"
            icon={<IconComment />}
            onClick={() => navigate(`/comments?siteId=${site.id}`)}
          >
            审核评论
          </Button>
          <Button
            theme="solid"
            type="primary"
            icon={<IconEdit />}
            onClick={() => setEditOpen(true)}
          >
            编辑站点
          </Button>
        </div>
      </header>

      {site.status === 'disabled' ? (
        <div className="marku-disabled-banner">
          <Banner
            type="danger"
            bordered
            fullMode={false}
            closeIcon={null}
            icon={<IconShield />}
            title="站点已停用"
            description="所有公共 API 请求都会被拒绝，重新启用后恢复。"
          />
          <Button
            theme="outline"
            type="tertiary"
            size="small"
            icon={<IconPlay />}
            loading={toggleStatusMutation.isPending}
            onClick={() => toggleStatusMutation.mutate('active')}
          >
            重新启用
          </Button>
        </div>
      ) : null}

      <section className="marku-section-bar">
        <div>
          <Typography.Title heading={5} className="marku-panel-title">
            核心指标
          </Typography.Title>
          <Typography.Text className="marku-panel-subtitle" type="tertiary">
            点赞与浏览量为累计值，趋势由右侧时间范围控制。
          </Typography.Text>
        </div>
        <RangeSwitcher value={range} onChange={setRange} />
      </section>

      <section className="marku-stat-grid">
        <StatCard
          label="累计浏览量"
          value={formatCompact(stats?.totalViews)}
          hint={`独立访客 ${formatNumber(stats?.totalUniqueViews)}`}
          icon={IconEyeOpened}
        />
        <StatCard
          label="累计点赞"
          value={formatCompact(likes?.totalLikes)}
          hint="所有页面合计"
          icon={IconLikeHeart}
        />
        <StatCard
          label="待审核评论"
          value={formatNumber(pendingQuery.data?.total)}
          hint="需要管理员处理"
          icon={IconComment}
        />
        <StatCard
          label="评论审核模式"
          value={moderationMeta[site.commentModeration].label}
          hint={
            site.commentModeration === 'pending'
              ? '新评论需人工通过'
              : '新评论自动公开'
          }
          icon={IconActivity}
        />
      </section>

      <section className="marku-site-detail-grid">
        <Card bodyStyle={{ padding: 0 }}>
          <div className="marku-panel-header">
            <div>
              <Typography.Title heading={5} className="marku-panel-title">
                互动趋势
              </Typography.Title>
              <Typography.Text className="marku-panel-subtitle" type="tertiary">
                浏览量、独立访客与点赞的每日变化。
              </Typography.Text>
            </div>
            <IconHistogram className="marku-panel-icon" />
          </div>
          <div className="marku-chart-panel">
            {statsQuery.isPending ? (
              <Skeleton className="marku-skeleton-fill" />
            ) : statsQuery.isError ? (
              <ErrorState
                error={statsQuery.error}
                onRetry={() => statsQuery.refetch()}
              />
            ) : (
              <TrendChart
                data={trendData}
                dualAxis
                series={[
                  {
                    key: 'views',
                    label: '浏览量',
                    color: '#6366f1',
                    type: 'area',
                  },
                  {
                    key: 'uniqueViews',
                    label: '独立访客',
                    color: '#0ea5e9',
                    type: 'line',
                  },
                  {
                    key: 'likes',
                    label: '点赞',
                    color: '#f43f5e',
                    type: 'line',
                    yAxis: 'right',
                  },
                ]}
              />
            )}
          </div>
        </Card>

        <div className="marku-detail-side">
          <Card bodyStyle={{ padding: 24 }}>
            <Typography.Title heading={5} className="marku-panel-title">
              站点信息
            </Typography.Title>
            <Descriptions
              className="marku-detail-descriptions"
              data={[
                { key: 'Slug', value: site.slug },
                {
                  key: 'Site Key',
                  value: site.siteKeyPrefix
                    ? `${site.siteKeyPrefix}…`
                    : '已吊销',
                },
                { key: '创建时间', value: formatDate(site.createdAt) },
                {
                  key: '最近更新',
                  value: formatDate(site.updatedAt, true),
                },
              ]}
            />
            <div className="marku-origin-section">
              <Typography.Text type="tertiary" size="small">
                允许来源
              </Typography.Text>
              <div className="marku-origin-tags">
                {site.allowedOrigins.length === 0 ? (
                  <Badge variant="warning">未限制（建议配置正式域名）</Badge>
                ) : (
                  site.allowedOrigins.map((origin) => (
                    <Badge key={origin} variant="outline" className="marku-code-font">
                      {origin}
                    </Badge>
                  ))
                )}
              </div>
            </div>
            <Link
              to={`/analytics?siteId=${site.id}`}
              className="marku-text-link marku-section-link"
            >
              查看完整数据
              <IconHistogram size="extra-small" />
            </Link>
          </Card>

          <Card bodyStyle={{ padding: 0 }}>
            <List
              header={<Typography.Title heading={5}>热门页面</Typography.Title>}
              dataSource={stats?.topPages.slice(0, 5) ?? []}
              emptyContent={
                <Typography.Text type="tertiary" size="small">
                  还没有浏览量数据。
                </Typography.Text>
              }
              renderItem={(page) => (
                <List.Item
                  key={page.path}
                  main={
                    <div className="marku-list-main">
                      <Typography.Text
                        ellipsis={{ showTooltip: true }}
                        size="small"
                        type="secondary"
                      >
                        {page.path}
                      </Typography.Text>
                    </div>
                  }
                  extra={
                    <Typography.Text strong>
                      {formatNumber(page.views)}
                    </Typography.Text>
                  }
                />
              )}
            />
          </Card>
        </div>
      </section>

      <IntegrationSnippets site={site} />

      <Card bodyStyle={{ padding: 0 }}>
        <div className="marku-panel-header">
          <div>
            <Typography.Title heading={5} className="marku-panel-title">
              站点操作
            </Typography.Title>
            <Typography.Text className="marku-panel-subtitle" type="tertiary">
              Key 管理与站点生命周期操作。
            </Typography.Text>
          </div>
        </div>
        <List>
          <List.Item
            main={
              <div className="marku-list-main">
                <Space vertical align="start" spacing={4}>
                  <Typography.Text strong>轮换 Site Key</Typography.Text>
                  <Typography.Paragraph size="small" type="tertiary">
                    生成新的完整 Key，旧 Key 立即失效，适合密钥泄露后处理。
                  </Typography.Paragraph>
                </Space>
              </div>
            }
            extra={
              <Button
                theme="outline"
                type="tertiary"
                size="small"
                icon={<IconRefresh />}
                onClick={() => setRotateOpen(true)}
              >
                轮换 Key
              </Button>
            }
          />
          <List.Item
            main={
              <div className="marku-list-main">
                <Space vertical align="start" spacing={4}>
                  <Typography.Text strong>吊销 Site Key</Typography.Text>
                  <Typography.Paragraph size="small" type="tertiary">
                    立即阻止该站点的所有公共 API
                    调用；可稍后重新轮换恢复。
                  </Typography.Paragraph>
                </Space>
              </div>
            }
            extra={
              <Button
                theme="outline"
                type="tertiary"
                size="small"
                icon={<IconKey />}
                disabled={!site.siteKeyPrefix}
                onClick={() => setRevokeOpen(true)}
              >
                吊销 Key
              </Button>
            }
          />
          <List.Item
            main={
              <div className="marku-list-main">
                <Space vertical align="start" spacing={4}>
                  <Typography.Text strong>
                    {site.status === 'active' ? '停用站点' : '启用站点'}
                  </Typography.Text>
                  <Typography.Paragraph size="small" type="tertiary">
                    停用会保留全部数据，随时可以重新启用。
                  </Typography.Paragraph>
                </Space>
              </div>
            }
            extra={
              <Button
                theme="outline"
                type="tertiary"
                size="small"
                icon={<StatusIcon />}
                loading={toggleStatusMutation.isPending}
                onClick={() =>
                  toggleStatusMutation.mutate(
                    site.status === 'active' ? 'disabled' : 'active',
                  )
                }
              >
                {site.status === 'active' ? '停用' : '启用'}
              </Button>
            }
          />
          <List.Item
            main={
              <div className="marku-list-main">
                <Space vertical align="start" spacing={4}>
                  <Typography.Text strong>删除站点</Typography.Text>
                  <Typography.Paragraph size="small" type="tertiary">
                    软删除后站点将从管理后台移除，历史数据不会立即物理清除。
                  </Typography.Paragraph>
                </Space>
              </div>
            }
            extra={
              <Button
                theme="solid"
                type="danger"
                size="small"
                icon={<IconDelete />}
                onClick={() => setDeleteOpen(true)}
              >
                删除站点
              </Button>
            }
          />
        </List>
      </Card>

      <EditSiteDialog
        site={site}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={() => setEditOpen(false)}
      />
      <ConfirmDialog
        open={rotateOpen}
        onClose={() => setRotateOpen(false)}
        onConfirm={() => rotateMutation.mutate()}
        loading={rotateMutation.isPending}
        destructive={false}
        title="轮换 Site Key？"
        description="新 Key 将仅展示一次。旧 Key 会立即失效，所有已部署的博客必须同步更新。"
        confirmLabel="生成新 Key"
      />
      <ConfirmDialog
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        onConfirm={() => revokeMutation.mutate()}
        loading={revokeMutation.isPending}
        title="吊销 Site Key？"
        description="吊销后该站点的公共 API 请求将全部失败。已有评论、浏览量和点赞数据会保留。"
        confirmLabel="确认吊销"
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        loading={deleteMutation.isPending}
        title="删除站点？"
        description="站点将从管理后台移除，相关数据不再可访问。此操作无法通过界面恢复，请确认已做好备份。"
        confirmLabel="删除站点"
      />
      <SiteKeyDialog site={keySite} onClose={() => setKeySite(null)} />
    </div>
  )
}

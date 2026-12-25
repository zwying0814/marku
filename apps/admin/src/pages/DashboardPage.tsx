import {
  IconArrowRight,
  IconArrowUpRight,
  IconComment,
  IconEyeOpened,
  IconGlobe,
  IconLikeHeart,
  IconPlus,
  IconStar,
} from '@douyinfe/semi-icons'
import {
  Avatar,
  Banner,
  Button,
  Card,
  List,
  Typography,
} from '@douyinfe/semi-ui'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation } from 'wouter'

import { PageHeader } from '@/components/PageHeader'
import { StatCard } from '@/components/StatCard'
import { TrendChart } from '@/components/TrendChart'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { RangeSwitcher } from '@/components/ui/range-switcher'
import { Skeleton, TableSkeleton } from '@/components/ui/skeleton'
import { adminApi } from '@/lib/admin-api'
import { moderationMeta, siteStatusMeta } from '@/lib/constants'
import { queryKeys } from '@/lib/query-keys'
import { formatCompact, formatDate, formatNumber } from '@/lib/utils'
import type { RangeKey } from '@/types/api'

export function DashboardPage() {
  const [range, setRange] = useState<RangeKey>('7d')
  const [, navigate] = useLocation()

  const overviewQuery = useQuery({
    queryKey: queryKeys.overview(range),
    queryFn: () => adminApi.overview(range),
  })
  const sitesQuery = useQuery({
    queryKey: queryKeys.sites({ page: 1, pageSize: 5 }),
    queryFn: () => adminApi.listSites({ page: 1, pageSize: 5 }),
  })

  const overview = overviewQuery.data
  const sites = sitesQuery.data?.items ?? []
  const trendData =
    overview?.trend.map((point) => ({
      date: point.date,
      views: Number(point.views),
      likes: Number(point.likes),
    })) ?? []

  return (
    <div className="marku-page-stack">
      <PageHeader
        eyebrow="Overview"
        title="工作台概览"
        description="查看所有站点的互动表现，并快速进入待处理内容。"
        actions={
          <>
            <RangeSwitcher value={range} onChange={setRange} />
            <Button
              theme="solid"
              type="primary"
              icon={<IconPlus />}
              onClick={() => navigate('/sites?create=1')}
            >
              新建站点
            </Button>
          </>
        }
      />

      {overviewQuery.isPending ? (
        <div className="marku-stat-grid">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="marku-stat-skeleton" />
          ))}
        </div>
      ) : overviewQuery.isError ? (
        <Card bodyStyle={{ padding: 0 }}>
          <ErrorState
            error={overviewQuery.error}
            onRetry={() => overviewQuery.refetch()}
          />
        </Card>
      ) : (
        <>
          <section className="marku-stat-grid">
            <StatCard
              label="站点"
              value={formatNumber(overview?.sites)}
              hint={`${sites.filter((site) => site.status === 'active').length} 个运行中`}
              icon={IconGlobe}
            />
            <StatCard
              label="评论"
              value={formatNumber(overview?.comments)}
              hint={`${formatNumber(overview?.pendingComments)} 条待审核`}
              icon={IconComment}
            />
            <StatCard
              label="浏览量"
              value={formatCompact(overview?.views)}
              hint="所有站点累计"
              icon={IconEyeOpened}
            />
            <StatCard
              label="点赞"
              value={formatCompact(overview?.likes)}
              hint="所有站点累计"
              icon={IconLikeHeart}
            />
          </section>

          {(overview?.pendingComments ?? 0) > 0 ? (
            <Link href="/comments?status=pending" className="marku-link-block">
              <Banner
                type="warning"
                fullMode={false}
                bordered
                closeIcon={null}
                title={`${overview?.pendingComments} 条评论等待审核`}
                description="及时处理可以让读者看到最新讨论。点击前往审核队列。"
              />
            </Link>
          ) : null}

          <section className="marku-dashboard-grid">
            <Card bodyStyle={{ padding: 0 }}>
              <div className="marku-panel-header">
                <div>
                  <Typography.Title heading={5} className="marku-panel-title">
                    全局互动趋势
                  </Typography.Title>
                  <Typography.Text
                    className="marku-panel-subtitle"
                    type="tertiary"
                  >
                    浏览量来自左侧坐标轴，点赞数来自右侧。
                  </Typography.Text>
                </div>
                <Badge variant="info">
                  {range === '7d' ? '近 7 天' : '近 30 天'}
                </Badge>
              </div>
              <div className="marku-chart-wrap">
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
                      key: 'likes',
                      label: '点赞',
                      color: '#f43f5e',
                      type: 'line',
                      yAxis: 'right',
                    },
                  ]}
                />
              </div>
            </Card>

            <div className="marku-dashboard-side">
              <Card
                className="marku-onboarding-card"
                bodyStyle={{ padding: 24 }}
              >
                <IconStar size="large" />
                <Typography.Title heading={5}>接入一个新博客</Typography.Title>
                <Typography.Paragraph>
                  创建站点、复制 Site Key，然后用公共 API
                  读取评论、浏览量和点赞。
                </Typography.Paragraph>
                <Button
                  className="marku-onboarding-action"
                  theme="outline"
                  type="tertiary"
                  icon={<IconArrowUpRight />}
                  iconPosition="right"
                  onClick={() => navigate('/sites?create=1')}
                >
                  开始创建
                </Button>
              </Card>

              <Card bodyStyle={{ padding: 20 }}>
                <Typography.Title heading={6} className="marku-panel-title">
                  数据健康度
                </Typography.Title>
                <dl className="marku-metric-list">
                  <div>
                    <dt>运行中站点</dt>
                    <dd>{overview?.sites ?? 0}</dd>
                  </div>
                  <div>
                    <dt>待审核占比</dt>
                    <dd>
                      {overview?.comments
                        ? Math.round(
                            (overview.pendingComments / overview.comments) *
                              100,
                          )
                        : 0}
                      %
                    </dd>
                  </div>
                  <div>
                    <dt>每千次浏览点赞</dt>
                    <dd>
                      {overview?.views
                        ? ((overview.likes / overview.views) * 1000).toFixed(1)
                        : '0.0'}
                    </dd>
                  </div>
                </dl>
              </Card>
            </div>
          </section>
        </>
      )}

      <Card bodyStyle={{ padding: 0 }}>
        <div className="marku-panel-header">
          <div>
            <Typography.Title heading={5} className="marku-panel-title">
              最近站点
            </Typography.Title>
            <Typography.Text className="marku-panel-subtitle" type="tertiary">
              快速查看各站点状态与接入信息。
            </Typography.Text>
          </div>
          <Link to="/sites" className="marku-text-link">
            查看全部
            <IconArrowRight size="extra-small" />
          </Link>
        </div>

        {sitesQuery.isPending ? (
          <TableSkeleton rows={4} />
        ) : sitesQuery.isError ? (
          <ErrorState
            error={sitesQuery.error}
            onRetry={() => sitesQuery.refetch()}
          />
        ) : sites.length === 0 ? (
          <EmptyState
            icon={IconGlobe}
            title="从第一个站点开始"
            description="创建站点后，这里会展示站点状态、评论入口和最近数据。"
            action={
              <Button
                theme="solid"
                type="primary"
                icon={<IconPlus />}
                onClick={() => navigate('/sites?create=1')}
              >
                创建站点
              </Button>
            }
          />
        ) : (
          <List
            dataSource={sites}
            renderItem={(site) => (
              <List.Item key={site.id}>
                <Link
                  to={`/sites/${site.id}`}
                  className="marku-site-row-link"
                >
                  <Avatar color="grey" shape="square">
                    <IconGlobe />
                  </Avatar>
                  <div className="marku-site-row-main">
                    <Typography.Text
                      strong
                      ellipsis={{ showTooltip: true }}
                    >
                      {site.name}
                    </Typography.Text>
                    <Typography.Text
                      ellipsis={{ showTooltip: true }}
                      size="small"
                      type="tertiary"
                    >
                      {site.domain || `/${site.slug}`}
                    </Typography.Text>
                  </div>
                  <div className="marku-site-row-meta">
                    <Typography.Text size="small" type="tertiary">
                      {moderationMeta[site.commentModeration].label}
                    </Typography.Text>
                    <Typography.Text size="small" type="tertiary">
                      {formatDate(site.createdAt)}
                    </Typography.Text>
                  </div>
                  <Badge variant={siteStatusMeta[site.status].variant}>
                    {siteStatusMeta[site.status].label}
                  </Badge>
                  <IconArrowUpRight size="small" />
                </Link>
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  )
}

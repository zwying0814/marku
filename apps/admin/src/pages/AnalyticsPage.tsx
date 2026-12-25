import {
  IconArrowUp,
  IconComment,
  IconEyeOpened,
  IconHistogram,
  IconLikeHeart,
  IconTickCircle,
  IconUserGroup,
} from '@douyinfe/semi-icons'
import {
  Card,
  List,
  Radio,
  RadioGroup,
  Select,
  Space,
  Typography,
} from '@douyinfe/semi-ui'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'wouter'

import { PageHeader } from '@/components/PageHeader'
import { StatCard } from '@/components/StatCard'
import { TrendChart } from '@/components/TrendChart'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { RangeSwitcher } from '@/components/ui/range-switcher'
import { Skeleton } from '@/components/ui/skeleton'
import { adminApi } from '@/lib/admin-api'
import { queryKeys } from '@/lib/query-keys'
import { formatCompact, formatNumber } from '@/lib/utils'
import type { RangeKey } from '@/types/api'

type TopTab = 'views' | 'likes'

export function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [range, setRange] = useState<RangeKey>('7d')
  const [topTab, setTopTab] = useState<TopTab>('views')
  const requestedSiteId = Number(searchParams.get('siteId'))

  const sitesQuery = useQuery({
    queryKey: queryKeys.sites({ page: 1, pageSize: 100 }),
    queryFn: () => adminApi.listSites({ page: 1, pageSize: 100 }),
  })
  const sites = sitesQuery.data?.items ?? []
  const selectedSite =
    sites.find((site) => site.id === requestedSiteId) ?? sites[0]
  const siteId = selectedSite?.id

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

  const statsQuery = useQuery({
    queryKey: queryKeys.siteStats(siteId ?? 0, range),
    queryFn: () => adminApi.siteStats(siteId ?? 0, range, 20),
    enabled: Boolean(siteId),
  })
  const likesQuery = useQuery({
    queryKey: queryKeys.siteLikes(siteId ?? 0, range),
    queryFn: () => adminApi.siteLikes(siteId ?? 0, range, 20),
    enabled: Boolean(siteId),
  })
  const commentsQuery = useQuery({
    queryKey: queryKeys.siteCommentStats(siteId ?? 0, range),
    queryFn: () => adminApi.siteCommentStats(siteId ?? 0, range),
    enabled: Boolean(siteId),
  })

  const stats = statsQuery.data
  const likes = likesQuery.data
  const commentStats = commentsQuery.data
  const likeByDate = new Map(likes?.trend.map((point) => [point.date, point]))
  const trendData =
    stats?.trend.map((point) => ({
      date: point.date,
      views: Number(point.views),
      uniqueViews: Number(point.uniqueViews),
      likes: Number(likeByDate.get(point.date)?.likes ?? 0),
    })) ?? []
  const rangeLikeDelta = (likes?.trend ?? []).reduce(
    (total, point) => total + Number(point.net),
    0,
  )
  const commentTrendData =
    commentStats?.trend.map((point) => ({
      date: point.date,
      comments: Number(point.comments),
      pending: Number(point.pending),
    })) ?? []
  const topItems =
    topTab === 'views'
      ? (stats?.topPages ?? []).map((item) => ({
          path: item.path,
          value: item.views,
          secondary: item.uniqueViews,
        }))
      : (likes?.topPages ?? []).map((item) => ({
          path: item.path,
          value: item.likes,
          secondary: 0,
        }))

  if (sitesQuery.isPending) {
    return (
      <div className="marku-page-stack">
        <Skeleton className="marku-skeleton-card" />
        <Skeleton className="marku-skeleton-chart" />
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
        eyebrow="Analytics"
        title="数据分析"
        description="按站点查看浏览量、独立访客、点赞与热门页面排行。"
        actions={
          <>
            <Select
              aria-label="选择站点"
              value={siteId}
              optionList={sites.map((site) => ({
                label: site.name,
                value: site.id,
              }))}
              onChange={(value) => {
                setSearchParams({ siteId: String(value) })
              }}
              className="marku-site-select"
            />
            <RangeSwitcher value={range} onChange={setRange} />
          </>
        }
      />

      {!selectedSite ? (
        <Card bodyStyle={{ padding: 0 }}>
          <EmptyState
            icon={IconHistogram}
            title="暂无可分析的站点"
            description="先创建一个站点并接入浏览量上报，数据会在这里汇总展示。"
          />
        </Card>
      ) : (
        <>
          {statsQuery.isError || likesQuery.isError ? (
            <Card bodyStyle={{ padding: 0 }}>
              <ErrorState
                error={statsQuery.error ?? likesQuery.error}
                onRetry={() => {
                  statsQuery.refetch()
                  likesQuery.refetch()
                }}
              />
            </Card>
          ) : (
            <>
              <section className="marku-stat-grid">
                {statsQuery.isPending ? (
                  Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="marku-stat-skeleton" />
                  ))
                ) : (
                  <>
                    <StatCard
                      label="累计浏览量"
                      value={formatCompact(stats?.totalViews)}
                      hint="包含重复访问"
                      icon={IconEyeOpened}
                    />
                    <StatCard
                      label="累计独立访客"
                      value={formatCompact(stats?.totalUniqueViews)}
                      hint="按访客与日期去重"
                      icon={IconUserGroup}
                    />
                    <StatCard
                      label="累计点赞"
                      value={formatCompact(likes?.totalLikes)}
                      hint="当前所有页面"
                      icon={IconLikeHeart}
                    />
                    <StatCard
                      label={`${range === '7d' ? '近 7 天' : '近 30 天'}净增点赞`}
                      value={
                        rangeLikeDelta > 0
                          ? `+${formatNumber(rangeLikeDelta)}`
                          : formatNumber(rangeLikeDelta)
                      }
                      hint="点赞减去取消点赞"
                      icon={IconArrowUp}
                    />
                  </>
                )}
              </section>

              <section className="marku-analytics-grid">
                <Card bodyStyle={{ padding: 0 }}>
                  <div className="marku-panel-header">
                    <div>
                      <Typography.Title heading={5} className="marku-panel-title">
                        {selectedSite.name} · 趋势
                      </Typography.Title>
                      <Typography.Text
                        className="marku-panel-subtitle"
                        type="tertiary"
                      >
                        浏览量、独立访客与点赞的每日变化。
                      </Typography.Text>
                    </div>
                    <Badge variant="info">
                      {range === '7d' ? '近 7 天' : '近 30 天'}
                    </Badge>
                  </div>
                  <div className="marku-chart-panel">
                    {statsQuery.isPending ? (
                      <Skeleton className="marku-skeleton-fill" />
                    ) : (
                      <TrendChart
                        height={300}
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

                <Card bodyStyle={{ padding: 0 }}>
                  <div className="marku-panel-header marku-panel-header-stack">
                    <Typography.Title heading={5} className="marku-panel-title">
                      热门页面
                    </Typography.Title>
                    <RadioGroup
                      type="button"
                      buttonSize="small"
                      name="top-pages-metric"
                      value={topTab}
                      onChange={(event) =>
                        setTopTab(event.target.value as TopTab)
                      }
                    >
                      <Radio value="views">按浏览</Radio>
                      <Radio value="likes">按点赞</Radio>
                    </RadioGroup>
                  </div>
                  {statsQuery.isPending || likesQuery.isPending ? (
                    <div className="marku-ranking-loading">
                      {Array.from({ length: 6 }).map((_, index) => (
                        <Skeleton key={index} className="marku-skeleton-row" />
                      ))}
                    </div>
                  ) : topItems.length === 0 ? (
                    <EmptyState
                      icon={IconHistogram}
                      title="暂无排行数据"
                      description="接入统计接口后，热门页面会出现在这里。"
                    />
                  ) : (
                    <List
                      dataSource={topItems.slice(0, 8)}
                      renderItem={(item, index) => (
                        <List.Item
                          key={item.path}
                          align="center"
                          header={
                            <Typography.Text
                              strong
                              size="small"
                              type={index < 3 ? 'warning' : 'tertiary'}
                            >
                              {index + 1}
                            </Typography.Text>
                          }
                          main={
                            <div className="marku-list-main">
                              <Typography.Text
                                ellipsis={{ showTooltip: true }}
                                size="small"
                                type="secondary"
                              >
                                {item.path}
                              </Typography.Text>
                            </div>
                          }
                          extra={
                            <Space vertical align="end" spacing={0}>
                              <Typography.Text strong>
                                {formatNumber(item.value)}
                              </Typography.Text>
                              {topTab === 'views' ? (
                                <Typography.Text
                                  size="small"
                                  type="tertiary"
                                >
                                  独立 {formatNumber(item.secondary)}
                                </Typography.Text>
                              ) : null}
                            </Space>
                          }
                        />
                      )}
                    />
                  )}
                </Card>
              </section>

              <section className="marku-analytics-grid marku-analytics-grid-secondary">
                <Card bodyStyle={{ padding: 0 }}>
                  <div className="marku-panel-header">
                    <div>
                      <Typography.Title heading={5} className="marku-panel-title">
                        评论趋势
                      </Typography.Title>
                      <Typography.Text
                        className="marku-panel-subtitle"
                        type="tertiary"
                      >
                        每日新增评论与其中待审核的数量。
                      </Typography.Text>
                    </div>
                    <IconComment className="marku-panel-icon" />
                  </div>
                  <div className="marku-chart-panel marku-chart-panel-compact">
                    {commentsQuery.isPending ? (
                      <Skeleton className="marku-skeleton-fill" />
                    ) : commentsQuery.isError ? (
                      <ErrorState
                        error={commentsQuery.error}
                        onRetry={() => commentsQuery.refetch()}
                      />
                    ) : (
                      <TrendChart
                        height={230}
                        data={commentTrendData}
                        series={[
                          {
                            key: 'comments',
                            label: '新增评论',
                            color: '#f59e0b',
                            type: 'area',
                          },
                          {
                            key: 'pending',
                            label: '待审核',
                            color: '#f43f5e',
                            type: 'line',
                          },
                        ]}
                      />
                    )}
                  </div>
                </Card>

                <Card bodyStyle={{ padding: 24 }}>
                  <div className="marku-section-heading">
                    <IconTickCircle />
                    <Typography.Title heading={5}>审核概况</Typography.Title>
                  </div>
                  {commentsQuery.isPending ? (
                    <div className="marku-ranking-loading">
                      {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="marku-skeleton-row" />
                      ))}
                    </div>
                  ) : (
                    <>
                      <dl className="marku-metric-list">
                        <div>
                          <dt>累计评论</dt>
                          <dd>{formatNumber(commentStats?.total)}</dd>
                        </div>
                        <div>
                          <dt>已通过</dt>
                          <dd className="marku-text-success">
                            {formatNumber(commentStats?.approved)}
                          </dd>
                        </div>
                        <div>
                          <dt>待审核</dt>
                          <dd className="marku-text-warning">
                            {formatNumber(commentStats?.pending)}
                          </dd>
                        </div>
                      </dl>
                      <div className="marku-progress">
                        <div className="marku-progress-track">
                          <div
                            className="marku-progress-fill"
                            style={{
                              width: `${
                                commentStats?.total
                                  ? Math.round(
                                      (commentStats.approved /
                                        commentStats.total) *
                                        100,
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                        <p>
                          公开率{' '}
                          {commentStats?.total
                            ? Math.round(
                                (commentStats.approved / commentStats.total) *
                                  100,
                              )
                            : 0}
                          %
                        </p>
                      </div>
                      <Link
                        to={`/comments?siteId=${selectedSite.id}&status=pending`}
                        className="marku-text-link marku-section-link"
                      >
                        处理待审核评论
                        <IconComment size="extra-small" />
                      </Link>
                    </>
                  )}
                </Card>
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}

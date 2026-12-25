import {
  IconArrowUpRight,
  IconComment,
  IconGlobe,
  IconKey,
  IconPlus,
  IconSearch,
} from '@douyinfe/semi-icons'
import {
  Button,
  Card,
  Input,
  List,
  Table,
  Typography,
} from '@douyinfe/semi-ui'
import type { ColumnProps } from '@douyinfe/semi-ui/lib/es/table'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useDeferredValue, useState } from 'react'
import { Link, useSearchParams } from 'wouter'

import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState } from '@/components/ui/error-state'
import { Pagination } from '@/components/ui/pagination'
import { TableSkeleton } from '@/components/ui/skeleton'
import { CreateSiteDialog } from '@/features/sites/CreateSiteDialog'
import { SiteKeyDialog } from '@/features/sites/SiteKeyDialog'
import { adminApi } from '@/lib/admin-api'
import { moderationMeta, siteStatusMeta } from '@/lib/constants'
import { queryKeys } from '@/lib/query-keys'
import { formatDate } from '@/lib/utils'
import type { Site, SiteWithKey } from '@/types/api'

const PAGE_SIZE = 10

export function SitesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const [page, setPage] = useState(1)
  const [keySite, setKeySite] = useState<SiteWithKey | null>(null)
  const createOpen = searchParams.get('create') === '1'

  const sitesQuery = useQuery({
    queryKey: queryKeys.sites({
      page,
      pageSize: PAGE_SIZE,
      q: deferredSearch,
    }),
    queryFn: () =>
      adminApi.listSites({
        page,
        pageSize: PAGE_SIZE,
        q: deferredSearch,
      }),
    placeholderData: keepPreviousData,
  })

  function setCreateOpen(open: boolean) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (open) next.set('create', '1')
      else next.delete('create')
      return next
    })
  }

  function clearSearch() {
    setSearch('')
    setPage(1)
  }

  const sites = sitesQuery.data?.items ?? []
  const total = sitesQuery.data?.total ?? 0
  const hasFilters = Boolean(deferredSearch)

  const columns: ColumnProps<Site>[] = [
    {
      title: '站点',
      dataIndex: 'name',
      width: 280,
      render: (_value, site) => (
        <Link to={`/sites/${site.id}`} className="marku-site-cell">
          <span className="marku-site-cell-icon">
            <IconGlobe />
          </span>
          <span>
            <strong>{site.name}</strong>
            <small>{site.domain || `/${site.slug}`}</small>
          </span>
        </Link>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 110,
      render: (_value, site) => (
        <Badge variant={siteStatusMeta[site.status].variant}>
          {siteStatusMeta[site.status].label}
        </Badge>
      ),
    },
    {
      title: '评论审核',
      dataIndex: 'commentModeration',
      width: 120,
      render: (_value, site) => (
        <Typography.Text type="secondary" size="small">
          {moderationMeta[site.commentModeration].label}
        </Typography.Text>
      ),
    },
    {
      title: 'Site Key',
      dataIndex: 'siteKeyPrefix',
      width: 180,
      render: (_value, site) =>
        site.siteKeyPrefix ? (
          <span className="marku-key-prefix">
            <IconKey size="small" />
            {site.siteKeyPrefix}…
          </span>
        ) : (
          <Badge variant="danger">已吊销</Badge>
        ),
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      width: 130,
      render: (_value, site) => (
        <Typography.Text type="tertiary" size="small">
          {formatDate(site.createdAt)}
        </Typography.Text>
      ),
    },
    {
      title: '操作',
      dataIndex: 'actions',
      align: 'right',
      width: 110,
      render: (_value, site) => (
        <div className="marku-table-actions">
          <Link
            to={`/comments?siteId=${site.id}`}
            className="marku-icon-link"
            aria-label={`查看 ${site.name} 的评论`}
            title="查看评论"
          >
            <IconComment />
          </Link>
          <Link
            to={`/sites/${site.id}`}
            className="marku-icon-link"
            aria-label={`打开 ${site.name} 详情`}
            title="站点详情"
          >
            <IconArrowUpRight />
          </Link>
        </div>
      ),
    },
  ]

  return (
    <div className="marku-page-stack">
      <PageHeader
        eyebrow="Sites"
        title="站点管理"
        description="每个站点拥有独立的 Site Key、评论队列与互动数据。"
        actions={
          <Button
            theme="solid"
            type="primary"
            icon={<IconPlus />}
            onClick={() => setCreateOpen(true)}
          >
            新建站点
          </Button>
        }
      />

      <Card bodyStyle={{ padding: 0 }}>
        <div className="marku-table-toolbar">
          <Input
            value={search}
            prefix={<IconSearch />}
            showClear
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            placeholder="搜索站点名称、slug 或域名"
            className="marku-search-input"
            aria-label="搜索站点"
          />
          <Typography.Text type="tertiary" size="small">
            共 {total} 个站点
          </Typography.Text>
        </div>

        {sitesQuery.isPending ? (
          <TableSkeleton rows={5} />
        ) : sitesQuery.isError ? (
          <ErrorState
            error={sitesQuery.error}
            onRetry={() => sitesQuery.refetch()}
          />
        ) : sites.length === 0 ? (
          <EmptyState
            icon={hasFilters ? IconSearch : IconGlobe}
            title={hasFilters ? '没有匹配的站点' : '还没有站点'}
            description={
              hasFilters
                ? '尝试调整关键词，或清空搜索条件。'
                : '创建第一个站点，获取 Site Key 后即可接入博客。'
            }
            action={
              hasFilters ? (
                <Button
                  theme="outline"
                  type="tertiary"
                  onClick={clearSearch}
                >
                  清空筛选
                </Button>
              ) : (
                <Button
                  theme="solid"
                  type="primary"
                  icon={<IconPlus />}
                  onClick={() => setCreateOpen(true)}
                >
                  创建站点
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="marku-table-desktop">
              <Table<Site>
                className="marku-table"
                columns={columns}
                dataSource={sites}
                rowKey="id"
                pagination={false}
                size="middle"
              />
            </div>

            <List
              className="marku-mobile-list"
              dataSource={sites}
              renderItem={(site) => (
                <List.Item key={site.id}>
                  <Link
                    to={`/sites/${site.id}`}
                    className="marku-mobile-link"
                  >
                    <div className="marku-mobile-head">
                      <div className="marku-mobile-main">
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
                      <Badge variant={siteStatusMeta[site.status].variant}>
                        {siteStatusMeta[site.status].label}
                      </Badge>
                    </div>
                    <div className="marku-mobile-meta">
                      <Typography.Text size="small" type="tertiary">
                        {moderationMeta[site.commentModeration].label}
                      </Typography.Text>
                      <Typography.Text size="small" type="tertiary">
                        {formatDate(site.createdAt)}
                      </Typography.Text>
                    </div>
                  </Link>
                </List.Item>
              )}
            />

            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <CreateSiteDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(site) => {
          setCreateOpen(false)
          setKeySite(site)
        }}
      />
      <SiteKeyDialog site={keySite} onClose={() => setKeySite(null)} />
    </div>
  )
}

import {
  IconBrackets,
  IconCode,
  IconFile,
} from '@douyinfe/semi-icons'
import { Button, Card, Typography } from '@douyinfe/semi-ui'
import { useState } from 'react'

import { CopyButton } from '@/components/ui/copy-button'
import { API_BASE_URL } from '@/lib/api'
import type { Site } from '@/types/api'

type SnippetTab = 'nextjs' | 'html'

const tabs: Array<{
  id: SnippetTab
  label: string
  icon: typeof IconCode
}> = [
  { id: 'nextjs', label: 'Next.js', icon: IconCode },
  { id: 'html', label: 'HTML / JS', icon: IconFile },
]

function buildSnippets() {
  const siteKey = 'YOUR_SITE_KEY'
  const apiBase = API_BASE_URL

  return {
    nextjs: `// app/blog/[slug]/marku-comments.tsx
const MARKU_API = '${apiBase}'
const SITE_KEY = '${siteKey}'

export async function getComments(path: string) {
  const response = await fetch(
    \`\${MARKU_API}/public/comments?path=\${encodeURIComponent(path)}&sort=asc\`,
    { headers: { 'X-Site-Key': SITE_KEY } },
  )
  if (!response.ok) throw new Error('Failed to load comments')
  const { data } = await response.json()
  return data.items
}

export async function getPageStats(path: string) {
  const response = await fetch(
    \`\${MARKU_API}/public/stats?paths=\${encodeURIComponent(path)}\`,
    { headers: { 'X-Site-Key': SITE_KEY } },
  )
  const { data } = await response.json()
  return data.items[0]
}`,
    html: `<script>
  const MARKU_API = '${apiBase}'
  const SITE_KEY = '${siteKey}'

  async function marku(path, options = {}) {
    const response = await fetch(MARKU_API + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-Site-Key': SITE_KEY,
        ...options.headers,
      },
    })
    const body = await response.json()
    if (!response.ok) throw new Error(body.message)
    return body.data
  }

  // 评论列表
  marku('/public/comments?path=' + encodeURIComponent(location.pathname))

  // 记录浏览量
  marku('/public/views', {
    method: 'POST',
    body: JSON.stringify({ path: location.pathname }),
  })
</script>`,
  }
}

export function IntegrationSnippets({ site }: { site: Site }) {
  const [tab, setTab] = useState<SnippetTab>('nextjs')
  const snippets = buildSnippets()
  const code = snippets[tab]

  return (
    <Card className="marku-integration-card" bodyStyle={{ padding: 0 }}>
      <div className="marku-panel-header">
        <div>
          <Typography.Title heading={5} className="marku-panel-title">
            接入代码
          </Typography.Title>
          <Typography.Text className="marku-panel-subtitle" type="tertiary">
            使用站点专属 Site Key 调用公共 API。
          </Typography.Text>
        </div>
        <CopyButton value={code} label="复制代码" />
      </div>

      <div className="marku-code-tabs">
        {tabs.map((item) => {
          const Icon = item.icon
          return (
            <Button
              key={item.id}
              size="small"
              theme={tab === item.id ? 'light' : 'borderless'}
              type={tab === item.id ? 'secondary' : 'tertiary'}
              icon={<Icon />}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          )
        })}
      </div>

      <div className="marku-code-block">
        <div className="marku-code-meta">
          <IconBrackets size="small" />
          {tab === 'nextjs'
            ? 'Server Component / Route Handler'
            : '纯静态页面'}
        </div>
        <pre>
          <code>{code}</code>
        </pre>
      </div>

      <div className="marku-integration-footer">
        当前 Key 前缀：
        <code>{site.siteKeyPrefix || '未配置'}</code>
        。完整 Key 只在创建或轮换时展示一次。
      </div>
    </Card>
  )
}

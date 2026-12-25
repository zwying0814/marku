import { IconGridView } from '@douyinfe/semi-icons'
import { Card } from '@douyinfe/semi-ui'
import { Link } from 'wouter'

import { EmptyState } from '@/components/ui/empty-state'

export function NotFoundPage() {
  return (
    <Card bodyStyle={{ padding: 0 }}>
      <EmptyState
        icon={IconGridView}
        title="页面不存在"
        description="你访问的页面可能已移动，或当前地址有误。"
        action={
          <Link to="/" className="marku-link-button">
            返回工作台
          </Link>
        }
      />
    </Card>
  )
}

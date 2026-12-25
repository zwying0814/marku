import { IconCloudStroked, IconRefresh } from '@douyinfe/semi-icons'
import { Button, Empty } from '@douyinfe/semi-ui'

import { extractErrorMessage } from '@/lib/utils'

export function ErrorState({
  error,
  onRetry,
  title = '加载失败',
}: {
  error: unknown
  onRetry?: () => void
  title?: string
}) {
  return (
    <div className="marku-empty-state">
      <Empty
        title={title}
        description={extractErrorMessage(error)}
        image={
          <span className="marku-empty-icon marku-empty-icon-danger">
            <IconCloudStroked size="extra-large" />
          </span>
        }
      >
        {onRetry ? (
          <Button
            theme="outline"
            type="tertiary"
            size="small"
            icon={<IconRefresh />}
            onClick={onRetry}
          >
            重试
          </Button>
        ) : null}
      </Empty>
    </div>
  )
}

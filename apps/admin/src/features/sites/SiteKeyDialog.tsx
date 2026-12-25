import { IconKey, IconShield } from '@douyinfe/semi-icons'
import { Banner, Button, Card, Typography } from '@douyinfe/semi-ui'

import { CopyButton } from '@/components/ui/copy-button'
import { Modal } from '@/components/ui/modal'
import type { SiteWithKey } from '@/types/api'

export function SiteKeyDialog({
  site,
  onClose,
}: {
  site: SiteWithKey | null
  onClose: () => void
}) {
  return (
    <Modal
      open={Boolean(site)}
      onClose={onClose}
      title="Site Key 已生成"
      description="这是唯一一次完整展示该 Key，请立即复制并保存到安全位置。"
      size="lg"
      footer={
        <>
          <Button theme="outline" type="tertiary" onClick={onClose}>
            我已保存
          </Button>
          <CopyButton
            value={site?.siteKey ?? ''}
            label="复制 Site Key"
            theme="solid"
            type="primary"
          />
        </>
      }
    >
      <div className="marku-dialog-stack">
        <Card className="marku-key-summary" bodyStyle={{ padding: 16 }}>
          <span className="marku-key-summary-icon">
            <IconKey size="large" />
          </span>
          <div>
            <Typography.Title heading={6}>{site?.name}</Typography.Title>
            <Typography.Text type="tertiary" size="small">
              Slug: {site?.slug}
            </Typography.Text>
          </div>
        </Card>

        <div>
          <Typography.Text
            className="marku-code-label"
            type="tertiary"
            size="small"
            strong
          >
            X-Site-Key
          </Typography.Text>
          <div className="marku-key-value">
            <code>{site?.siteKey}</code>
            <CopyButton
              value={site?.siteKey ?? ''}
              showLabel={false}
              size="small"
              theme="borderless"
              type="tertiary"
              className="marku-key-copy"
            />
          </div>
        </div>

        <Banner
          type="warning"
          bordered
          fullMode={false}
          closeIcon={null}
          icon={<IconShield />}
          description="服务端只保存 Key 的哈希与前后缀。关闭此窗口后无法再次查看完整 Key；如遗失，请轮换生成新 Key。"
        />
      </div>
    </Modal>
  )
}

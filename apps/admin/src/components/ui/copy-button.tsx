import { IconCopy, IconTick } from '@douyinfe/semi-icons'
import { Button, Toast } from '@douyinfe/semi-ui'
import type { BaseButtonProps } from '@douyinfe/semi-ui/lib/es/button'
import { useState } from 'react'

type CopyButtonProps = Omit<BaseButtonProps, 'onClick' | 'children'> & {
  value: string
  label?: string
  showLabel?: boolean
}

export function CopyButton({
  value,
  label = '复制',
  showLabel = true,
  size = 'small',
  theme = 'outline',
  type = 'tertiary',
  ...props
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      Toast.success('已复制到剪贴板')
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      Toast.error('复制失败，请手动选择文本复制')
    }
  }

  return (
    <Button
      size={size}
      theme={theme}
      type={type}
      icon={copied ? <IconTick /> : <IconCopy />}
      onClick={handleCopy}
      aria-label={label}
      {...props}
    >
      {showLabel ? (copied ? '已复制' : label) : null}
    </Button>
  )
}

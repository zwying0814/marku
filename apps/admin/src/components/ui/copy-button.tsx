import { IconCopy, IconTick } from '@douyinfe/semi-icons'
import { Toast } from '@douyinfe/semi-ui'
import { useState } from 'react'

import { Button, type ButtonProps } from '@/components/ui/button'

type CopyButtonProps = Omit<ButtonProps, 'onClick'> & {
  value: string
  label?: string
  showLabel?: boolean
}

export function CopyButton({
  value,
  label = '复制',
  showLabel = true,
  size = 'sm',
  variant = 'outline',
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
      type="button"
      size={size}
      variant={variant}
      onClick={handleCopy}
      aria-label={label}
      {...props}
    >
      {copied ? <IconTick size="small" /> : <IconCopy size="small" />}
      {showLabel ? (copied ? '已复制' : label) : null}
    </Button>
  )
}

import { Avatar as SemiAvatar } from '@douyinfe/semi-ui'

import { cn, getInitials } from '@/lib/utils'

type AvatarProps = {
  src?: string
  name: string
  className?: string
}

export function Avatar({ src, name, className }: AvatarProps) {
  return (
    <SemiAvatar
      src={src}
      alt={`${name} 的头像`}
      size="small"
      color="indigo"
      className={cn('marku-avatar', className)}
      imgAttr={{ referrerPolicy: 'no-referrer', loading: 'lazy' }}
    >
      {getInitials(name)}
    </SemiAvatar>
  )
}

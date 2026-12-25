import { Button as SemiButton } from '@douyinfe/semi-ui'
import type { ButtonHTMLAttributes } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'

type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

export type ButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'type'
> & {
  type?: 'button' | 'submit' | 'reset'
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  block?: boolean
}

type ButtonVisualProps = {
  theme: 'solid' | 'light' | 'outline' | 'borderless'
  type: 'primary' | 'secondary' | 'tertiary' | 'danger'
}

const variantProps: Record<ButtonVariant, ButtonVisualProps> = {
  primary: { theme: 'solid', type: 'primary' },
  secondary: { theme: 'light', type: 'secondary' },
  outline: { theme: 'outline', type: 'tertiary' },
  ghost: { theme: 'borderless', type: 'tertiary' },
  danger: { theme: 'solid', type: 'danger' },
}

const sizeProps: Record<ButtonSize, 'small' | 'default' | 'large'> = {
  sm: 'small',
  md: 'default',
  lg: 'large',
  icon: 'default',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  block = false,
  disabled,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const visual = variantProps[variant]
  return (
    <SemiButton
      htmlType={type}
      size={sizeProps[size]}
      circle={size === 'icon'}
      theme={visual.theme}
      type={visual.type}
      loading={loading}
      block={block}
      disabled={disabled}
      {...props}
    >
      {children}
    </SemiButton>
  )
}

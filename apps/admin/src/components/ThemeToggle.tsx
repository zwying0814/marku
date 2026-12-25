import { IconMoon, IconSun } from '@douyinfe/semi-icons'
import { Button } from '@douyinfe/semi-ui'

import { useThemeStore } from '@/stores/theme'

export function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggleTheme)

  return (
    <Button
      theme="borderless"
      type="tertiary"
      icon={theme === 'dark' ? <IconSun /> : <IconMoon />}
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
      title={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
    />
  )
}

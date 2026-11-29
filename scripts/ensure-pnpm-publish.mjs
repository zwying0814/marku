const agent = process.env.npm_config_user_agent ?? ''

if (!agent.startsWith('pnpm/')) {
  console.error(
    '请使用 `pnpm publish` 发布 @marku/embed。\n' +
      'npm publish 会把 package.json 里的 workspace: 协议原样带到 npm，导致用户安装失败。',
  )
  process.exit(1)
}

# Changelog

所有重要变更记录在此文件中。版本号遵循语义化版本。

## [Unreleased]

### Added

- `Release` 工作流：推送 `v*` tag 时按 `CHANGELOG.md` 对应版本自动创建 GitHub Release 并设为 Latest。

### Changed

- GHCR 镜像不再推送 `major.minor` 滚动 tag（如 `0.4`），仅保留精确版本与 `latest`（手动触发时为 `edge`）。

### Planned

- Next.js 接入示例
- 评论提交幂等键

## [0.4.0] - 2026-12-25

### Added

- `Publish NPM` 工作流：推送 `v*` tag 时通过 npm Trusted Publishing（OIDC）
  发布尚未存在于 npm 的包版本，与镜像构建使用同一个 commit。
- 公共认证接口 `POST /api/v1/public/auth/login` 与
  `GET /api/v1/public/auth/me`，评论提交支持可选 `Authorization: Bearer`；
  登录用户评论使用其账号资料，管理员评论自动通过审核并跳过反垃圾检查。
- 评论响应新增 `userId`、`authorRole`、`badgeName`、`badgeColor`、`isVerified`；
  `users` 新增 `website`、`badgeName`、`badgeColor`，默认管理员徽章为「管理员」。
- 新增 `pnpm seed:test` 测试数据脚本，幂等写入测试用户、站点、评论、浏览量
  与点赞数据。
- 新增公共批量接口 `POST /api/v1/public/views/batch` 与
  `POST /api/v1/public/stats/batch`，单次最多支持 100 条路径。
- `@marku/client` 客户端新增 `statsBatch()`、`views.batch()` 批量方法，以及
  `auth.login()`、`auth.me()`、`token` 请求选项与用户/评论身份类型。
- API 开发模式改用 Air 热更新，`pnpm dev:api` 监听 Go 源码与 `.env` 变化后
  自动重新编译并重启。
- 管理端用户、公共评论与管理评论接口新增 `avatarUrl`，参考 Artalk 使用邮箱哈希
  生成 Gravatar 兼容头像；支持 `MARKU_AVATAR_MIRROR`、`MARKU_AVATAR_PARAMS`
  配置镜像与参数（默认 `sha256=1&d=mp&s=240`），Admin 图片加载失败时回退首字母。
- 评论参考 Artalk 支持离线 IP 属地与 UA 记录：新增
  `MARKU_IP_REGION_ENABLED`、`MARKU_IP_REGION_DB_PATH`、`MARKU_IP_REGION_PRECISION`，
  支持 ip2region `.xdb` 与标准版 `.ipdb`；评论创建时保存 `ipRegion`，公共接口以
  `ua` 返回原始 User-Agent（提交体可覆盖），管理员回复记录真实 UA 与属地，
  Admin 评论详情解析显示浏览器与系统。

### Removed

- 移除 `@marku/embed` Web Components 包、`/embed/v1` 分发与相关文档。
- 清空 `examples/` 示例目录，移除根脚本 `dev:html-example` 与对应文档入口，仅保留无头 API、`@marku/client` 与文档。

### Changed

- 破坏性变更：`admins` 表与 Admin 模型迁移为 `users` 表与 User 模型，不做旧表兼容。
- 破坏性变更：评论作者改为通过 `user_id` 关联 `users` 表，不再保存作者快照字段
  与 `is_admin`；匿名评论必须填写作者名与邮箱，使用已注册账号邮箱评论返回 `403`，
  需通过公共登录接口获取 JWT。旧库表结构不兼容，升级需重建数据库。
- 破坏性变更：时间统一按东八区（UTC+8）写入，按日统计与 `from`/`to` 日期筛选使用
  东八区边界；旧 UTC 数据不自动转换，MySQL DSN 需 `loc=Asia%2FShanghai`，
  PostgreSQL 建议 `TimeZone=Asia/Shanghai`。
- `users` 新增 `role` 字段（`admin` / `user` / `guest`），管理端接口仅允许
  `admin` 角色访问，为多用户支持做准备。
- 调整首次初始化的默认管理员账号与密码；默认管理员角色为 `admin`。
- 未配置 `MARKU_JWT_SECRET` 时，管理端登录返回明确的配置修复指引。
- `MARKU_VIEW_MAX_BATCH_PATHS` 默认值由 50 调整为 100（上限 100）。
- 各 `.env.example` 为全部环境变量补充用途、默认值与取值范围注释。
- 单二进制、Docker 镜像与 CI 仅构建和内置 Admin 静态资源。
- IP 属地默认数据库路径由 `./data/ip2region.xdb` 调整为 `./data/qqwry.ipdb`，
  仍同时支持 ip2region `.xdb` 与标准版 `.ipdb`。
- Admin 构建与测试工具迁移至 Rsbuild 与 Rstest，API 地址环境变量改为 `PUBLIC_API_BASE_URL`。
- Admin 路由由 `react-router-dom` 迁移至 `wouter`。
- Admin 使用 `cn` 包替代 `clsx` 与 `tailwind-merge`。
- Admin 使用 `react-hot-toast` 替代 Sonner 提供操作结果反馈。
- Admin 迁移至 Semi Design，评论列表与详情展示用户徽章。

## [0.3.2] - 2026-11-26

### Added

- 首次启动默认创建管理员 `admin` / `123456`，无需任何管理员环境变量。
- `PATCH /api/v1/admin/auth/profile`：验证当前密码后修改登录账号与密码。
- Admin「账号与安全」支持同时修改登录账号和密码，修改后当前会话继续有效。
- 登录页与文档提示默认账号，并要求首次登录后立即修改。
- `deploy/install.sh`：主机侧安装脚本，支持 install / upgrade / status / logs /
  backup / uninstall。

### Changed

- 移除 `MARKU_ADMIN_EMAIL` 与 `MARKU_ADMIN_PASSWORD`；管理员不再通过环境变量配置。
- Docker Compose 与安装脚本不再要求或生成管理员凭据。
- 管理员登录标识改为通用“账号”，不再强制邮箱格式。

### Security

- 默认密码仅用于首次初始化，部署后应立即在后台修改账号与密码。

## [0.3.1] - 2026-11-25

### Fixed

- Docker 镜像在全新克隆构建时缺少 `/embed/v1` 组件脚本。镜像内现在会构建
  `@marku/embed` 并复制产物，不再依赖本地被忽略的构建文件。

### Added

- GitHub Actions 镜像工作流：推送 `v*` tag 时构建 `linux/amd64` 与
  `linux/arm64` 多架构镜像并发布到 GHCR。

### Changed

- 版本升级至 `0.3.1`。

## [0.3.0] - 2026-11-25

### Added

- `@marku/client`：类型化公共 API 客户端，覆盖站点、评论、浏览量、点赞与聚合统计。
- `@marku/embed`：`<marku-comments>`、`<marku-like>`、`<marku-stats>` Web Components。
- 两个包补充 npm 发布配置：`publishConfig`（public）、`exports`、
  `prepublishOnly`、`unpkg`/`jsdelivr` 入口与 MIT 许可证。
- Shadow DOM 默认隔离、CSS 变量与 `::part()` 主题契约，以及 `no-shadow` Light DOM 模式。
- 组件事件：`marku:comment-submitted`、`marku:like-change`、`marku:error`。
- 单二进制新增 `/embed/v1/marku-embed.js` 与 `/embed/v1/marku-embed.iife.js` 分发。
- 纯 HTML 示例新增 `embed.html` 组件版本。
- 文档新增《TypeScript 客户端》与《Web Component 嵌入》。

### Changed

- `apps/docs` 重命名为 `apps/web`，定位为独立官网与文档站，Rspress `base` 改为 `/`。
- 文档站不再构建进 Docker 镜像或单二进制；二进制只内置 Admin 与 `/embed/v1`。
- 根脚本改为 `dev:web`，新增 `publish:client` / `publish:embed`。
- 版本升级至 `0.3.0`。

## [0.2.0] - 2026-11-24

### Added

- 单二进制发行：Admin 与 Rspress Docs 通过 `go:embed` 内置于 API。
- `pnpm build:binary`：自动构建前端、复制静态资源并编译 Go 二进制。
- 单容器 Docker 构建：一个 `marku-api` 进程同时提供 API、Admin 和 Docs。

### Changed

- Admin 移至根路径 `/`，Rspress Docs 使用 `/docs/`。
- Swagger UI 从 `/docs` 迁移到 `/swagger`。
- Docker Compose 移除独立 Admin 服务，仅保留 API 服务。
- 内置 Admin 与 API 同源，不再需要跨域配置。
- 版本升级至 `0.2.0`。

### Notes

- 静态资源仍可独立构建和部署，但官方 Release 以单二进制为主。

## [0.1.0] - 2026-11-24

### Added

- Go + Gin + GORM 多站点动态内容 API。
- 管理员 JWT、bcrypt 密码与初始管理员 seed。
- 站点 CRUD、Site Key 生成、轮换、吊销与来源白名单。
- 评论提交、审核、楼中楼、管理员回复、批量操作和反垃圾策略。
- 浏览量、独立访客、Bot 过滤、点赞与趋势统计。
- OpenAPI 3 文档、Swagger UI 与共享 TypeScript 类型。
- React + Tailwind CSS 管理后台，包含看板、站点、数据、评论与设置页面。
- Rspress 文档站，覆盖快速开始、接入、API、部署、备份和发布清单。
- 纯 HTML/CSS/JavaScript 接入示例，包含评论、浏览量和点赞。
- Docker Compose、Admin Nginx 静态托管与 SQLite/PostgreSQL 部署说明。
- GitHub Actions CI、Vitest 与 Go race 测试。

### Security

- 公共与管理接口使用不同凭证。
- 评论不公开邮箱、IP 哈希和 User Agent。
- Site Key 仅保存哈希和展示前缀。
- 公共写请求支持站点级 origin 校验。
- 点赞提供幂等 `PUT` / `DELETE`。


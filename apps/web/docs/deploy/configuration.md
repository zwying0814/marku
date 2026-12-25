---
title: 环境变量
description: API 生产配置、数据库、CORS、评论、统计和日志。
outline: [2, 3]
---

# 环境变量

## 生产必填

```dotenv
MARKU_ENV=production
MARKU_JWT_SECRET=至少32位随机字符串
MARKU_IP_HASH_SALT=用于评论IP哈希的随机字符串
```

生产环境规则：

- `MARKU_JWT_SECRET` 至少 32 字符。
- `MARKU_IP_HASH_SALT` 生产必填。
- 首次启动会创建默认管理员 `marku@admin.com` / `123456`，登录后请立即修改。
- 管理员账号与密码不通过环境变量配置。

## HTTP

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `MARKU_HTTP_ADDR` | `:36580` | API 监听地址 |
| `MARKU_HTTP_MAX_BODY_BYTES` | `1048576` | 最大请求体 |
| `MARKU_HTTP_READ_TIMEOUT` | `15s` | 读取超时 |
| `MARKU_HTTP_WRITE_TIMEOUT` | `30s` | 写入超时 |
| `MARKU_HTTP_IDLE_TIMEOUT` | `60s` | 空闲超时 |
| `MARKU_HTTP_SHUTDOWN_TIMEOUT` | `10s` | 优雅退出时间 |
| `MARKU_HTTP_TRUSTED_PROXIES` | 空 | 可信反向代理 IP/CIDR，禁止 `*` |

## 数据库

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `MARKU_DB_DRIVER` | `sqlite` | `sqlite` / `postgres` / `mysql` |
| `MARKU_DB_DSN` | `./data/marku.db` | 数据库连接串 |
| `MARKU_DB_AUTO_MIGRATE` | 开发 `true`，生产 `false` | 启动时自动迁移 |
| `MARKU_DB_MAX_OPEN_CONNS` | `25` | SQLite 固定为 1 |
| `MARKU_DB_MAX_IDLE_CONNS` | `10` | SQLite 固定为 1 |
| `MARKU_DB_CONN_MAX_LIFETIME` | `30m` | 连接寿命 |

### SQLite

```dotenv
MARKU_DB_DRIVER=sqlite
MARKU_DB_DSN=/data/marku.db
```

### PostgreSQL

```dotenv
MARKU_DB_DRIVER=postgres
MARKU_DB_DSN=host=postgres user=marku password=change-me dbname=marku port=5432 sslmode=disable TimeZone=Asia/Shanghai
```

### MySQL

```dotenv
MARKU_DB_DRIVER=mysql
MARKU_DB_DSN=marku:change-me@tcp(mysql:3306)/marku?charset=utf8mb4&parseTime=True&loc=Asia%2FShanghai
```

Compose 默认设置 `MARKU_DB_AUTO_MIGRATE=true`。如果生产环境关闭自动迁移，
需要在发布前从源码仓库使用同一数据库连接串执行：

```bash
pnpm migrate
```

## 管理端认证

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `MARKU_JWT_SECRET` | 空 | JWT 签名密钥 |
| `MARKU_JWT_TTL` | `8h` | 登录有效期 |

修改 JWT Secret 会让已有管理员会话立即失效。

## 头像

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `MARKU_AVATAR_MIRROR` | `https://www.gravatar.com/avatar/` | Gravatar 兼容的头像服务地址 |
| `MARKU_AVATAR_PARAMS` | `sha256=1&d=mp&s=240` | 头像服务查询参数 |

用户与评论响应通过 `avatarUrl` 返回基于邮箱哈希生成的头像地址，原始邮箱不会出现在公共接口中。
默认参数包含 `sha256=1`（使用 SHA-256 哈希邮箱）、`d=mp`（无头像时返回默认头像）与
`s=240`（头像尺寸 240px）。如果使用的镜像不支持 SHA-256，从参数中去掉 `sha256=1`，
后端会自动改用 MD5 哈希。

常见国内镜像：

- WeAvatar：`https://weavatar.com/avatar/`
- Cravatar：`https://cravatar.cn/avatar/`

Admin 会显示评论者与当前用户的头像；图片加载失败时回退为姓名首字母。

## CORS 与站点来源

```dotenv
MARKU_CORS_ALLOWED_ORIGINS=
```

注意：

- 官方二进制中 Admin 与 API 同源，不需要额外 CORS 配置。
- 只有当管理端从其他域名访问管理 API 时，才需要加入全局 CORS。
- 公共路径按设计允许跨域读取，仍必须提供有效 Site Key。
- 公共写请求会进一步校验站点自己的 `allowedOrigins`。
- 生产环境应为每个站点配置正式博客 origin，而不是留空。

## 限流

```dotenv
MARKU_RATE_LIMIT_ENABLED=true
MARKU_RATE_LIMIT_RPS=20
MARKU_RATE_LIMIT_BURST=40
```

限流按客户端 IP 计数，默认存储在进程内存中。多实例部署时每个实例独立计数；
如需全局限流，应在反向代理或网关层实现。

## 评论

```dotenv
MARKU_COMMENT_RATE_LIMIT_WINDOW=10m
MARKU_COMMENT_RATE_LIMIT_MAX=5
MARKU_COMMENT_MIN_SUBMIT_DURATION=2s
MARKU_COMMENT_MAX_LENGTH=2000
MARKU_COMMENT_MAX_LINKS=3
MARKU_COMMENT_MAX_DEPTH=3
MARKU_COMMENT_DUPLICATE_WINDOW=10m
```

## IP 属地与 UA

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `MARKU_IP_REGION_ENABLED` | `false` | 是否在创建评论时解析并保存 IP 属地 |
| `MARKU_IP_REGION_DB_PATH` | `./data/qqwry.ipdb` | 离线 IP 库路径 |
| `MARKU_IP_REGION_PRECISION` | `province` | `country` / `province` / `city` |

该能力参考 Artalk，使用本地离线库，不请求第三方 IP 接口。推荐标准版 qqwry
`.ipdb`（一个文件同时支持 IPv4 与 IPv6），也支持 ip2region `.xdb`。下载标准版：

```bash
mkdir -p data
curl -L -o data/qqwry.ipdb \
  https://cdn.jsdelivr.net/npm/qqwry.ipdb/qqwry.ipdb
```

```dotenv
MARKU_IP_REGION_ENABLED=true
MARKU_IP_REGION_DB_PATH=./data/qqwry.ipdb
MARKU_IP_REGION_PRECISION=province
MARKU_HTTP_TRUSTED_PROXIES=127.0.0.1
```

- 属地在评论创建时解析并写入 `comments.ip_region`，之后不会重算。
- 修改 `MARKU_IP_REGION_PRECISION` 只影响之后创建的评论，历史评论不会回填。
- 数据库缺失或损坏时只记录警告并禁用功能，不会阻止评论提交。
- 反向代理部署需要将代理地址填入 `MARKU_HTTP_TRUSTED_PROXIES`，否则解析到的是代理 IP。
- Docker Compose 默认在容器内读取 `/data/qqwry.ipdb`；启用时把数据库放入
  `marku-data` 数据卷，或通过 `MARKU_IP_REGION_DB_PATH` 指向容器内其他路径。

评论会记录提交请求的原始 User-Agent，管理员回复也会记录实际回复请求的 UA。
公共接口以 `ua` 返回该值，通过请求体 `ua` 可覆盖请求头；管理接口字段名为
`userAgent`，Admin 评论详情会解析显示浏览器、系统与原始 UA。

## 浏览量

```dotenv
MARKU_VIEW_DEDUPE_BY_VISITOR_DAY=false
MARKU_VIEW_FILTER_BOTS=true
MARKU_VIEW_MAX_BATCH_PATHS=100
```

`MARKU_VIEW_DEDUPE_BY_VISITOR_DAY=true` 且请求包含 `visitorId` 时，独立访客才会
按访客与日期去重累计。`views` 始终按上报次数累加。

## 日志

```dotenv
MARKU_LOG_LEVEL=info
MARKU_LOG_FORMAT=json
```

生产环境推荐：

- `MARKU_LOG_LEVEL=info`
- `MARKU_LOG_FORMAT=json`

每个请求都有请求 ID，可通过 `X-Request-ID` 关联日志与客户端问题。

## 配置检查

API 启动时会校验关键配置。配置错误会直接退出并输出原因。检查顺序建议：

1. JWT Secret 长度。
2. 默认管理员密码是否已在首次登录后修改。
3. 数据库驱动与 DSN。
4. CORS origin 是否包含协议和端口。
5. 可信代理是否填写了具体 IP，而不是 `*`。

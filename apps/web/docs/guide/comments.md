---
title: 评论
description: 评论提交、审核、楼中楼、管理员回复与反垃圾策略。
outline: [2, 3]
---

# 评论

评论以站点和 canonical path 为作用域。不同站点、不同文章的评论完全隔离。

## 评论状态

| 状态 | 是否公开 | 说明 |
| --- | --- | --- |
| `pending` | 否 | 等待管理员审核 |
| `approved` | 是 | 公开展示 |
| `rejected` | 否 | 管理员拒绝 |
| `spam` | 否 | 标记为垃圾评论 |

公共评论列表只返回 `approved` 评论及其已通过的子回复。

## 审核模式

每个站点可选择：

- `pending`：先审后发，新评论默认进入待审核队列。
- `approved`：自动公开，适合信任度高的站点。

创建站点后可在 Admin 的「站点详情 → 编辑站点」中修改。

## 提交评论

```http
POST /api/v1/public/comments
X-Site-Key: mk_your_site_key
Content-Type: application/json
```

```json
{
  "path": "/posts/hello",
  "parentId": 12,
  "authorName": "Alice",
  "authorEmail": "alice@example.com",
  "authorWebsite": "https://alice.example.com",
  "content": "写得很清楚，谢谢分享。",
  "honeypot": "",
  "formStartedAt": 1763952000000,
  "ua": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
}
```

携带 `Authorization: Bearer <token>` 时会忽略请求体里的作者资料，使用当前登录用户的
昵称、邮箱与网站；登录态可来自 `POST /api/v1/public/auth/login`。匿名评论必须填写
`authorName` 与 `authorEmail`，系统按邮箱查找或创建 `guest` 用户。

成功响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": 42,
    "status": "pending",
    "createdAt": "2026-11-24T08:00:00Z"
  }
}
```

接入方应根据 `status` 显示不同提示：

- `approved`：评论已发布。
- `pending`：评论已提交，审核通过后展示。

## 字段限制

| 字段 | 限制 |
| --- | --- |
| `path` | 必填，最长 512 字符 |
| `authorName` | 匿名评论必填，1–100 字符；登录态下可省略 |
| `authorEmail` | 匿名评论必填，合法邮箱，最长 255 字符；属于已注册账号时需先登录 |
| `authorWebsite` | 可选，`http` / `https` URL，最长 255 字符 |
| `content` | 必填，默认最多 2000 字符 |
| `formStartedAt` | 表单打开时的 Unix 毫秒时间戳 |
| `ua` | 可选，覆盖请求头的 User-Agent，最长 512 字节 |

原始邮箱与 IP 哈希不会出现在公共评论响应中。评论的 `ua` 与解析后的 `ipRegion`
会作为公开元数据返回，供接入方展示 UA 徽标与 IP 属地；未记录时字段省略。

评论响应中的 `avatarUrl` 是基于作者邮箱哈希生成的 Gravatar 兼容头像地址，
不会暴露原始邮箱。默认使用 SHA-256 哈希（`sha256=1&d=mp&s=240`），可通过
`MARKU_AVATAR_MIRROR` 与 `MARKU_AVATAR_PARAMS` 配置镜像和参数；图片加载失败时
建议回退到姓名首字母。

## IP 属地与 UA

IP 属地按 Artalk 的方式使用本地离线数据库，通过 `MARKU_IP_REGION_ENABLED=true`
开启，默认关闭。推荐标准版 qqwry `.ipdb`（一个文件同时支持 IPv4 与 IPv6），
也支持 ip2region `.xdb`；默认路径为 `./data/qqwry.ipdb`，可显示到国家、
省份（默认）或城市：

```dotenv
MARKU_IP_REGION_ENABLED=true
MARKU_IP_REGION_DB_PATH=./data/qqwry.ipdb
MARKU_IP_REGION_PRECISION=province
```

属地在创建评论时解析并写入 `ipRegion`；如果数据库缺失或损坏，API 会记录警告并
禁用该能力，不会导致评论提交失败。启用前已创建的历史评论不会回填属地。
反向代理部署时必须正确配置可信代理，否则
API 解析到的是代理 IP：

```dotenv
MARKU_HTTP_TRUSTED_PROXIES=127.0.0.1
```

评论创建时会记录原始 User-Agent 到 `userAgent`（管理接口）并以 `ua` 返回公共接口。
公共评论提交体可传 `ua` 修正浏览器上报值，未传时使用请求头。管理员回复同样记录
实际回复请求的 UA 与 IP 属地，不再使用固定的 `"admin"` 占位值。

## 楼中楼

回复时设置 `parentId`。默认最大深度为 3，即：

```text
根评论 → 第 1 层回复 → 第 2 层回复
```

超过深度返回 `400`。接入 UI 可以在默认深度内隐藏更深的回复按钮，也可以直接
让 API 返回错误并提示。

## 反垃圾

默认策略：

- 蜜罐字段 `honeypot` 必须为空。
- `formStartedAt` 与提交时间差至少 2 秒。
- 同一 IP 10 分钟内最多 5 条评论。
- 同一 IP、路径和内容 10 分钟内不允许重复。
- 评论中最多 3 个链接。
- 拒绝控制字符。

可通过环境变量调整：

```dotenv
MARKU_COMMENT_MIN_SUBMIT_DURATION=2s
MARKU_COMMENT_RATE_LIMIT_MAX=5
MARKU_COMMENT_RATE_LIMIT_WINDOW=10m
MARKU_COMMENT_DUPLICATE_WINDOW=10m
MARKU_COMMENT_MAX_DEPTH=3
MARKU_COMMENT_MAX_LENGTH=2000
MARKU_COMMENT_MAX_LINKS=3
MARKU_IP_REGION_ENABLED=false
MARKU_IP_REGION_DB_PATH=./data/qqwry.ipdb
MARKU_IP_REGION_PRECISION=province
```

## 管理员回复

管理员在 Admin 评论详情抽屉中回复。管理员回复：

- 通过 `user_id` 关联当前管理员用户
- 由用户角色推导 `authorRole=admin`、`isAdmin=true`、`isVerified=true`
- 默认徽章为「管理员」，API 同时返回 `badgeName` / `badgeColor`
- 状态为 `approved`
- 与普通回复一样以楼中楼结构返回
- 记录管理员回复请求的 User-Agent 与 IP 属地

## 作者身份与徽章

评论不再单独保存管理员布尔值，而是像 Artalk 一样通过 `user_id` 关联 `users` 表：

- 匿名评论填写邮箱时，自动查找或创建 `guest` 用户。
- 已注册用户（`user`）或管理员（`admin`）可调用
  `POST /api/v1/public/auth/login` 获取 JWT，并在提交评论时携带
  `Authorization: Bearer <token>`。
- 管理员通过前台登录后提交的评论自动审核通过，并跳过反垃圾频率/重复检查。
- 匿名请求若使用已注册账号的邮箱会返回 `403`，避免冒充管理员或其他用户。

公共评论响应新增身份字段：

- `userId`：关联用户 ID
- `authorRole`：`admin` / `user` / `guest`，未关联用户时为空字符串
- `badgeName`、`badgeColor`：用户徽章
- `isAdmin`：由关联用户角色推导
- `isVerified`：已注册用户或管理员为 `true`，匿名游客为 `false`

前端展示徽章时应优先使用 `badgeName` / `badgeColor`，不要再通过作者昵称或邮箱判断管理员。

## 渲染安全

评论内容按原文字符保存。接入方必须使用文本节点渲染，禁止直接 `innerHTML`：

```js
textElement.textContent = comment.content
```

## 相关接口

- [公共评论接口](/api/public#评论)
- [管理评论接口](/api/admin#评论管理)

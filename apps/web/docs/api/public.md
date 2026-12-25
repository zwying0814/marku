---
title: 公共接口
description: 博客前端使用的 Site Key 接口。
outline: [2, 3]
---

# 公共接口

所有请求必须携带：

```http
X-Site-Key: mk_your_site_key
```

## 站点信息

```http
GET /api/v1/public/site
```

响应 `data`：

```json
{
  "id": 1,
  "name": "My Blog",
  "slug": "my-blog",
  "domain": "blog.example.com",
  "commentModeration": "pending"
}
```

## 登录

前台管理员或已注册用户可通过公共接口登录，获取后续评论使用的 JWT：

```http
POST /api/v1/public/auth/login
Content-Type: application/json
```

```json
{
  "email": "owner@example.com",
  "password": "your-password"
}
```

响应 `data`：

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "expiresAt": "2026-12-26T08:00:00Z",
  "user": {
    "id": 1,
    "email": "owner@example.com",
    "nickname": "Owner",
    "avatarUrl": "https://www.gravatar.com/avatar/...?sha256=1&d=mp&s=240",
    "website": "https://example.com",
    "role": "admin",
    "badgeName": "管理员",
    "badgeColor": "#0083FF",
    "isAdmin": true,
    "isVerified": true
  }
}
```

读取当前登录用户：

```http
GET /api/v1/public/auth/me
Authorization: Bearer <token>
```

`guest` 账号不能通过该接口登录；账号被禁用返回 `403`，凭据错误返回 `401`。

## 聚合统计

```http
GET /api/v1/public/stats?paths=/posts/hello,/about&visitorId=...
```

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `paths` | 是 | 逗号分隔或重复参数，默认最多 100 个路径 |
| `visitorId` | 否 | 用于返回当前访客的 `liked` |

路径较多时推荐使用 POST，将 `paths` 放在 JSON 请求体中：

```http
POST /api/v1/public/stats/batch
Content-Type: application/json
```

```json
{
  "paths": ["/posts/hello", "/about"],
  "visitorId": "1f46c3f4-1b7c-4cea-9a52-5c66ee7f4bb5"
}
```

响应 `data.items[]`：

```json
{
  "path": "/posts/hello",
  "comments": 12,
  "views": 101,
  "uniqueViews": 63,
  "likes": 18,
  "liked": false
}
```

## 评论

### 列表

```http
GET /api/v1/public/comments?path=/posts/hello&page=1&pageSize=20&sort=asc
```

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `path` | 必填 | canonical path |
| `page` | `1` | 根评论分页 |
| `pageSize` | `20` | 1–100 |
| `sort` | `asc` | `asc` / `desc` |

响应：

```json
{
  "items": [
    {
      "id": 1,
      "parentId": null,
      "userId": 8,
      "authorName": "Alice",
      "avatarUrl": "https://www.gravatar.com/avatar/ff8d9819fc0e12bf0d24892e45987e249a28dce836a85cad60e28eaaa8c6d976?sha256=1&d=mp&s=240",
      "authorWebsite": "https://alice.example.com",
      "authorRole": "guest",
      "content": "谢谢分享。",
      "isAdmin": false,
      "isVerified": false,
      "ipRegion": "福建",
      "ua": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      "createdAt": "2026-11-24T08:00:00Z",
      "replies": [
        {
          "id": 2,
          "parentId": 1,
          "userId": 1,
          "authorName": "Admin",
          "avatarUrl": "https://www.gravatar.com/avatar/...?sha256=1&d=mp&s=240",
          "authorWebsite": "",
          "authorRole": "admin",
          "badgeName": "管理员",
          "badgeColor": "#0083FF",
          "content": "感谢阅读。",
          "isAdmin": true,
          "isVerified": true,
          "ipRegion": "福建",
          "ua": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
          "createdAt": "2026-11-24T08:05:00Z"
        }
      ]
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20
}
```

`total` 是根评论数量，`replies` 内嵌在返回的根评论中。

`ipRegion` 是创建评论时根据客户端 IP 解析并保存的属地，只有启用
`MARKU_IP_REGION_ENABLED` 且解析成功时才返回；它不包含原始 IP。
`ua` 是评论的原始 User-Agent，未记录时省略。管理后台会进一步解析出浏览器与系统信息。
`ua` 可由提交方覆盖，属于不可信展示数据，前端必须按文本渲染。

`authorName`、`avatarUrl`、`authorWebsite`、`authorRole`、`badgeName`、`badgeColor`、
`isAdmin` 与 `isVerified` 均从评论关联的用户解析；前端应依据 `badgeName` 或
`authorRole` 展示身份，不要通过昵称或邮箱判断管理员。

`avatarUrl` 由后端使用评论者邮箱的哈希生成，原始邮箱不会暴露。默认使用
SHA-256 哈希与 Gravatar 默认头像（`d=mp&s=240`），可通过
`MARKU_AVATAR_MIRROR`、`MARKU_AVATAR_PARAMS` 调整头像服务与参数，详见
[环境变量](/deploy/configuration#头像)。前端可在图片加载失败时回退到姓名首字母。

### 提交

```http
POST /api/v1/public/comments
Content-Type: application/json
```

```json
{
  "path": "/posts/hello",
  "parentId": null,
  "authorName": "Alice",
  "authorEmail": "alice@example.com",
  "authorWebsite": "https://alice.example.com",
  "content": "谢谢分享。",
  "honeypot": "",
  "formStartedAt": 1763952000000,
  "ua": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
}
```

携带 `Authorization: Bearer <token>` 时以当前登录用户身份评论，此时可省略
`authorName`，其余作者资料被忽略；匿名评论填写了已注册账号的邮箱会返回 `403`。

`ua` 可选，用于覆盖请求头中的 User-Agent（与 Artalk 的前端修正行为一致）；不传或为空白时
使用请求的 `User-Agent`，最长保存 512 字节。

成功返回 `201`：

```json
{
  "id": 42,
  "status": "pending",
  "createdAt": "2026-11-24T08:00:00Z"
}
```

常见错误：

| 状态 | 原因 |
| --- | --- |
| `400` | 字段无效、父评论无效、嵌套过深、蜜罐或时间戳异常 |
| `409` | 重复评论 |
| `429` | 同一 IP 提交过快或超过频率限制 |

### 已通过数量

```http
GET /api/v1/public/comments/count?path=/posts/hello
```

```json
{
  "count": 12
}
```

## 浏览量

### 记录

```http
POST /api/v1/public/views
Content-Type: application/json
```

```json
{
  "path": "/posts/hello",
  "visitorId": "1f46c3f4-1b7c-4cea-9a52-5c66ee7f4bb5"
}
```

```json
{
  "views": 102,
  "uniqueViews": 64,
  "recorded": true
}
```

`recorded=false` 表示请求被 Bot 过滤，计数未变化。

### 批量读取

```http
GET /api/v1/public/views?paths=/posts/hello,/posts/second
```

路径较多时推荐使用 POST，将 `paths` 放在 JSON 请求体中：

```http
POST /api/v1/public/views/batch
Content-Type: application/json
```

```json
{
  "paths": ["/posts/hello", "/posts/second"]
}
```

```json
{
  "items": [
    {
      "path": "/posts/hello",
      "views": 102,
      "uniqueViews": 64
    }
  ]
}
```

单次最多 `MARKU_VIEW_MAX_BATCH_PATHS` 个路径（默认 100，范围 1–100），缺失路径返回 0。

## 点赞

### 读取

```http
GET /api/v1/public/likes?path=/posts/hello&visitorId=...
```

```json
{
  "likes": 18,
  "liked": true
}
```

### 点赞

```http
PUT /api/v1/public/likes
Content-Type: application/json
```

```json
{
  "path": "/posts/hello",
  "visitorId": "1f46c3f4-1b7c-4cea-9a52-5c66ee7f4bb5"
}
```

### 取消点赞

```http
DELETE /api/v1/public/likes?path=%2Fposts%2Fhello&visitorId=1f46c3f4-1b7c-4cea-9a52-5c66ee7f4bb5
```

`PUT` 与 `DELETE` 都是幂等的，推荐用于页面交互。

### 切换

```http
POST /api/v1/public/likes
```

请求体同 `PUT`。该接口会反转当前状态，不建议带自动重试。

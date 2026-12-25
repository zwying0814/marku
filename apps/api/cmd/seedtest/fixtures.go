package main

import (
	"marku/api/internal/model"
	"marku/api/internal/service"
)

const (
	uaChromeMac     = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
	uaSafariMac     = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15"
	uaSafariIPhone  = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
	uaFirefoxWin    = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"
	uaEdgeWin       = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"
	uaAndroidChrome = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
)

type testUser struct {
	Email    string
	Nickname string
	Role     string
	Status   string
}

var testUsers = []testUser{
	{Email: testAdminEmail, Nickname: "Marku Admin", Role: model.RoleAdmin, Status: model.UserStatusActive},
	{Email: "marku-editor@marku.test", Nickname: "Lin Editor", Role: model.RoleUser, Status: model.UserStatusActive},
	{Email: "marku-reader@marku.test", Nickname: "Chen Reader", Role: model.RoleUser, Status: model.UserStatusActive},
	{Email: "marku-disabled@marku.test", Nickname: "Disabled Tester", Role: model.RoleUser, Status: model.UserStatusDisabled},
	{Email: "marku-guest@marku.test", Nickname: "Guest Visitor", Role: model.RoleGuest, Status: model.UserStatusActive},
}

type commentSeed struct {
	Parent        int
	AuthorName    string
	AuthorEmail   string
	AuthorWebsite string
	Content       string
	Status        string
	IsAdmin       bool
	IP            string
	IPRegion      string
	UserAgent     string
	DaysAgo       int
	HoursAgo      int
}

type pathComments struct {
	Path     string
	Comments []commentSeed
}

type testSite struct {
	Name              string
	Slug              string
	Domain            string
	AllowedOrigins    []string
	CommentModeration string
	Paths             []string
	Threads           []pathComments
}

var testSites = []testSite{
	{
		Name:              "Marku Test Blog",
		Slug:              "marku-test-blog",
		Domain:            "blog.marku.test",
		AllowedOrigins:    []string{"http://localhost:36581", "https://blog.marku.test"},
		CommentModeration: model.CommentModerationApproved,
		Paths:             []string{"/posts/hello-marku", "/posts/self-hosted-comments", "/posts/release-notes"},
		Threads: []pathComments{
			{
				Path: "/posts/hello-marku",
				Comments: []commentSeed{
					{Parent: noParent, AuthorName: "林未", AuthorEmail: "linwei@example.test", AuthorWebsite: "https://linwei.example.test", Content: "自托管评论系统看起来很清爽，部署文档也很清楚，准备在自己的博客上试试。", Status: model.CommentStatusApproved, IP: "203.0.113.10", IPRegion: "上海", UserAgent: uaChromeMac, DaysAgo: 12, HoursAgo: 3},
					{Parent: 0, AuthorName: "陈宇", AuthorEmail: "wangyu@example.test", Content: "赞同，尤其是静态站点不用改构建流程这一点很吸引我。", Status: model.CommentStatusApproved, IP: "198.51.100.24", IPRegion: "北京", UserAgent: uaFirefoxWin, DaysAgo: 11, HoursAgo: 5},
					{Parent: 1, AuthorName: "Marku Admin", AuthorEmail: service.DefaultUserEmail, Content: "感谢支持！如果接入过程中遇到问题，可以直接在这里留言。", Status: model.CommentStatusApproved, IsAdmin: true, IP: "203.0.113.2", IPRegion: "广东", UserAgent: uaChromeMac, DaysAgo: 10, HoursAgo: 2},
					{Parent: 0, AuthorName: "陈默", AuthorEmail: "chenmo@example.test", AuthorWebsite: "https://chenmo.example.test", Content: "请问支持 Hugo 吗？文档里好像还没看到相关示例。", Status: model.CommentStatusApproved, IP: "192.0.2.33", IPRegion: "浙江", UserAgent: uaSafariIPhone, DaysAgo: 9, HoursAgo: 7},
					{Parent: noParent, AuthorName: "赵一鸣", AuthorEmail: "zhaoyiming@example.test", Content: "这个评论系统支持导出评论数据吗？想先确认一下迁移方案。", Status: model.CommentStatusPending, IP: "198.51.100.61", IPRegion: "四川", UserAgent: uaEdgeWin, DaysAgo: 6, HoursAgo: 4},
					{Parent: noParent, AuthorName: "Best Deals", AuthorEmail: "promo@example.test", AuthorWebsite: "https://spam.example.test", Content: "Buy cheap backlinks and guaranteed SEO traffic, visit https://spam.example.test now!", Status: model.CommentStatusSpam, IP: "192.0.2.99", IPRegion: "美国", UserAgent: uaAndroidChrome, DaysAgo: 4, HoursAgo: 1},
					{Parent: noParent, AuthorName: "刘洋", AuthorEmail: "liuyang@example.test", Content: "Off-topic test comment used to verify the rejected status in the admin panel.", Status: model.CommentStatusRejected, IP: "203.0.113.77", IPRegion: "江苏", UserAgent: uaSafariMac, DaysAgo: 3, HoursAgo: 6},
				},
			},
			{
				Path: "/posts/self-hosted-comments",
				Comments: []commentSeed{
					{Parent: noParent, AuthorName: "周舟", AuthorEmail: "zhouzhou@example.test", Content: "文章里对比的几种方案很实用，SQLite 单文件部署对个人博客来说足够省心。", Status: model.CommentStatusApproved, IP: "198.51.100.18", IPRegion: "上海", UserAgent: uaChromeMac, DaysAgo: 8, HoursAgo: 2},
					{Parent: noParent, AuthorName: "孙悦", AuthorEmail: "sunyue@example.test", Content: "我比较关心备份，直接复制数据库文件就可以吗？", Status: model.CommentStatusApproved, IP: "203.0.113.45", IPRegion: "北京", UserAgent: uaSafariIPhone, DaysAgo: 7, HoursAgo: 4},
					{Parent: 1, AuthorName: "周舟", AuthorEmail: "zhouzhou@example.test", Content: "可以的，我用定时任务每天复制一份数据库文件到对象存储，恢复时停掉服务替换即可。", Status: model.CommentStatusApproved, IP: "198.51.100.18", IPRegion: "上海", UserAgent: uaChromeMac, DaysAgo: 6, HoursAgo: 1},
					{Parent: noParent, AuthorName: "吴桐", AuthorEmail: "wutong@example.test", Content: "评论审核能不能按站点单独设置？想给文档站开启先审后发。", Status: model.CommentStatusPending, IP: "192.0.2.58", IPRegion: "广东", UserAgent: uaFirefoxWin, DaysAgo: 2, HoursAgo: 5},
					{Parent: noParent, AuthorName: "Casino Bonus", AuthorEmail: "bonus@example.test", AuthorWebsite: "https://spam.example.test", Content: "Claim your welcome bonus today, limited time offer for test data.", Status: model.CommentStatusSpam, IP: "192.0.2.140", IPRegion: "美国", UserAgent: uaAndroidChrome, DaysAgo: 1, HoursAgo: 2},
				},
			},
			{
				Path: "/posts/release-notes",
				Comments: []commentSeed{
					{Parent: noParent, AuthorName: "高远", AuthorEmail: "gaoyuan@example.test", Content: "0.3 版本的批量统计接口正好解决了列表页的性能问题。", Status: model.CommentStatusApproved, IP: "203.0.113.91", IPRegion: "湖北", UserAgent: uaChromeMac, DaysAgo: 5, HoursAgo: 6},
					{Parent: 0, AuthorName: "Marku Admin", AuthorEmail: service.DefaultUserEmail, Content: "感谢反馈，欢迎继续试用新版本。", Status: model.CommentStatusApproved, IsAdmin: true, IP: "203.0.113.2", IPRegion: "广东", UserAgent: uaChromeMac, DaysAgo: 4, HoursAgo: 3},
					{Parent: noParent, AuthorName: "何雨", AuthorEmail: "heyu@example.test", Content: "升级之后头像显示正常了，文档里的头像配置说明也很清楚。", Status: model.CommentStatusApproved, IP: "198.51.100.84", IPRegion: "浙江", UserAgent: uaSafariIPhone, DaysAgo: 2, HoursAgo: 8},
					{Parent: noParent, AuthorName: "测试账号", AuthorEmail: "tester@example.test", Content: "这是一条待审核评论，用来验证后台审核流程。", Status: model.CommentStatusPending, IP: "192.0.2.12", IPRegion: "四川", UserAgent: uaEdgeWin, DaysAgo: 1, HoursAgo: 1},
				},
			},
		},
	},
	{
		Name:              "Marku Test Docs",
		Slug:              "marku-test-docs",
		Domain:            "docs.marku.test",
		AllowedOrigins:    []string{"http://localhost:36582", "https://docs.marku.test"},
		CommentModeration: model.CommentModerationPending,
		Paths:             []string{"/docs/getting-started", "/docs/configuration", "/docs/api/comments"},
		Threads: []pathComments{
			{
				Path: "/docs/getting-started",
				Comments: []commentSeed{
					{Parent: noParent, AuthorName: "李想", AuthorEmail: "lixiang@example.test", Content: "跟着快速开始走了一遍，十分钟内就跑起来了。", Status: model.CommentStatusApproved, IP: "203.0.113.21", IPRegion: "上海", UserAgent: uaChromeMac, DaysAgo: 10, HoursAgo: 5},
					{Parent: 0, AuthorName: "Marku Admin", AuthorEmail: service.DefaultUserEmail, Content: "很高兴对你有帮助，欢迎提出改进建议。", Status: model.CommentStatusApproved, IsAdmin: true, IP: "203.0.113.2", IPRegion: "广东", UserAgent: uaChromeMac, DaysAgo: 9, HoursAgo: 2},
					{Parent: noParent, AuthorName: "张弛", AuthorEmail: "zhangchi@example.test", Content: "Docker Compose 示例里的环境变量注释能再详细一点吗？", Status: model.CommentStatusPending, IP: "198.51.100.55", IPRegion: "北京", UserAgent: uaFirefoxWin, DaysAgo: 3, HoursAgo: 4},
					{Parent: noParent, AuthorName: "陆离", AuthorEmail: "luli@example.test", Content: "请问可以用 MySQL 吗？想和现有站点共用数据库实例。", Status: model.CommentStatusPending, IP: "192.0.2.37", IPRegion: "江苏", UserAgent: uaSafariMac, DaysAgo: 2, HoursAgo: 7},
					{Parent: noParent, AuthorName: "沈清", AuthorEmail: "shenqing@example.test", Content: "文档站的示例代码可以直接复制，体验很好。", Status: model.CommentStatusApproved, IP: "203.0.113.66", IPRegion: "浙江", UserAgent: uaSafariIPhone, DaysAgo: 1, HoursAgo: 3},
				},
			},
			{
				Path: "/docs/configuration",
				Comments: []commentSeed{
					{Parent: noParent, AuthorName: "顾北", AuthorEmail: "gubei@example.test", Content: "配置项说明很完整，IP 哈希盐值记得在生产环境换成随机值。", Status: model.CommentStatusApproved, IP: "198.51.100.29", IPRegion: "上海", UserAgent: uaChromeMac, DaysAgo: 7, HoursAgo: 2},
					{Parent: noParent, AuthorName: "许愿", AuthorEmail: "xuyuan@example.test", Content: "JWT 过期时间设置得比较合理，默认值可以覆盖大多数场景。", Status: model.CommentStatusApproved, IP: "203.0.113.71", IPRegion: "北京", UserAgent: uaFirefoxWin, DaysAgo: 6, HoursAgo: 6},
					{Parent: 1, AuthorName: "Marku Admin", AuthorEmail: service.DefaultUserEmail, Content: "是的，生产环境建议同时调整 JWT 密钥和 IP 哈希盐值。", Status: model.CommentStatusApproved, IsAdmin: true, IP: "203.0.113.2", IPRegion: "广东", UserAgent: uaChromeMac, DaysAgo: 5, HoursAgo: 1},
					{Parent: noParent, AuthorName: "宋词", AuthorEmail: "songci@example.test", Content: "CORS 白名单留空时是允许所有来源吗？文档里写的是默认允许，想确认一下。", Status: model.CommentStatusPending, IP: "192.0.2.74", IPRegion: "四川", UserAgent: uaAndroidChrome, DaysAgo: 1, HoursAgo: 5},
				},
			},
			{
				Path: "/docs/api/comments",
				Comments: []commentSeed{
					{Parent: noParent, AuthorName: "方圆", AuthorEmail: "fangyuan@example.test", Content: "批量查询接口支持一次传 100 个 path，列表页终于不用逐个请求了。", Status: model.CommentStatusApproved, IP: "203.0.113.101", IPRegion: "上海", UserAgent: uaChromeMac, DaysAgo: 4, HoursAgo: 3},
					{Parent: noParent, AuthorName: "江枫", AuthorEmail: "jiangfeng@example.test", Content: "评论的 UA 信息会保留多久？后台能看到完整的 User-Agent 吗？", Status: model.CommentStatusPending, IP: "198.51.100.93", IPRegion: "浙江", UserAgent: uaSafariIPhone, DaysAgo: 3, HoursAgo: 6},
					{Parent: noParent, AuthorName: "秦朗", AuthorEmail: "qinlang@example.test", Content: "Duplicate test comment used to verify the rejected status.", Status: model.CommentStatusRejected, IP: "192.0.2.44", IPRegion: "北京", UserAgent: uaFirefoxWin, DaysAgo: 2, HoursAgo: 2},
					{Parent: noParent, AuthorName: "Lucky Winner", AuthorEmail: "lucky@example.test", AuthorWebsite: "https://spam.example.test", Content: "Congratulations! You are today's lucky visitor, click here to claim your prize.", Status: model.CommentStatusSpam, IP: "192.0.2.166", IPRegion: "美国", UserAgent: uaAndroidChrome, DaysAgo: 1, HoursAgo: 1},
				},
			},
		},
	},
}

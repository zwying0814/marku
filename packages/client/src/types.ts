export interface PublicSite {
  id?: number
  name?: string
  slug?: string
  domain?: string
  commentModeration?: 'pending' | 'approved'
}

export interface PublicComment {
  id?: number
  parentId?: number | null
  userId?: number
  authorName?: string
  avatarUrl?: string
  authorWebsite?: string
  authorRole?: 'admin' | 'user' | 'guest' | ''
  badgeName?: string
  badgeColor?: string
  content?: string
  isAdmin?: boolean
  isVerified?: boolean
  ipRegion?: string
  ua?: string
  createdAt?: string
  replies?: PublicComment[]
}

export interface PublicCommentPage {
  items?: PublicComment[]
  total?: number
  page?: number
  pageSize?: number
}

export interface CommentListQuery {
  path: string
  page?: number
  pageSize?: number
  sort?: 'asc' | 'desc'
}

export interface CreateCommentInput {
  path: string
  parentId?: number | null
  authorName?: string
  authorEmail?: string
  authorWebsite?: string
  content: string
  honeypot?: string
  formStartedAt?: number
  ua?: string
}

export interface CommentSubmitResult {
  id?: number
  status?: 'pending' | 'approved'
  createdAt?: string
}

export interface PublicUser {
  id?: number
  email?: string
  nickname?: string
  avatarUrl?: string
  website?: string
  role?: 'admin' | 'user' | 'guest'
  badgeName?: string
  badgeColor?: string
  isAdmin?: boolean
  isVerified?: boolean
}

export interface PublicLoginInput {
  email: string
  password: string
}

export interface PublicLoginResult {
  token?: string
  expiresAt?: string
  user?: PublicUser
}

export interface PageStats {
  path?: string
  comments?: number
  views?: number
  uniqueViews?: number
  likes?: number
  liked?: boolean
}

export interface PageViewItem {
  path?: string
  views?: number
  uniqueViews?: number
}

export interface RecordViewResult {
  views?: number
  uniqueViews?: number
  recorded?: boolean
}

export interface LikeState {
  likes?: number
  liked?: boolean
}

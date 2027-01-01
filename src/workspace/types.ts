export type RemoteAccount = {
  id: string
  username: string
  displayName: string
  bio?: string
  role: 'user' | 'admin'
  status: 'active' | 'disabled'
  createdAt: string
  updatedAt: string
}

export type RemoteSessionInfo = {
  connected: boolean
  serverUrl: string
  keyConfigured: boolean
  keyMasked: string
  lastUsername: string
  account: RemoteAccount | null
}

export type ServerSettings = {
  siteName: string
  allowSelfRegister: boolean
  maxMessageLength: number
}

export type AdminOverview = {
  service: string
  version: string
  listen: string
  keyMasked: string
  settings: ServerSettings
  accountCount: number
  adminCount: number
  groupCount: number
  messageCount: number
  dmCount: number
  boardCount: number
  postCount: number
  commentCount: number
  inboxCount: number
  activeSessions: number
}

export type RemoteGroup = {
  id: string
  name: string
  description?: string
  visibility: 'public' | 'private'
  creatorId: string
  memberCount: number
  messageCount: number
  createdAt: string
}

export type RemoteGroupMessage = {
  id: string
  seq: number
  groupId: string
  senderId: string
  senderUsername: string
  senderDisplayName: string
  content: string
  mentionedUsernames?: string[]
  createdAt: string
}

export type AdminDMThread = {
  accountAId: string
  accountAUsername: string
  accountBId: string
  accountBUsername: string
  messageCount: number
  lastMessage: string
  lastMessageAt: string
}

export type RemoteDirectMessage = {
  id: string
  seq: number
  fromId: string
  fromUsername: string
  fromDisplayName: string
  toId: string
  toUsername: string
  toDisplayName: string
  content: string
  createdAt: string
}

export type RemoteForumBoard = {
  id: string
  name: string
  description?: string
  creatorId: string
  creatorUsername: string
  postCount: number
  createdAt: string
}

export type RemoteForumPost = {
  id: string
  boardId: string
  boardName?: string
  title: string
  content: string
  authorId: string
  authorUsername: string
  authorDisplayName: string
  commentCount: number
  createdAt: string
}

export type RemoteForumComment = {
  id: string
  postId: string
  parentCommentId?: string
  authorId: string
  authorUsername: string
  authorDisplayName: string
  content: string
  createdAt: string
  replies?: RemoteForumComment[]
}

export type RemoteForumPostDetail = {
  post: RemoteForumPost
  comments: RemoteForumComment[]
}

export type AdminNavTab = 'overview' | 'accounts' | 'groups' | 'dms' | 'forum'

export type PendingDangerAction = {
  title: string
  targetLabel: string
  consequence: string
  confirmLabel: string
  execute: () => Promise<void>
}

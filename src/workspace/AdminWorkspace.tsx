import * as React from 'react'
import { useToast } from '../feedback'
import type { DirectClient } from '../types'
import { AccountsTab } from './AccountsTab'
import { AdminLoginView } from './AdminLoginView'
import {
  appendCommentToDetail,
  appendGroupMessage,
  patchAccountInList,
  removeAccountFromList,
  removeBoardAndPosts,
  removeCommentFromDetail,
  removeGroupSelection,
} from './adminState'
import { ConfirmModal } from './ConfirmModal'
import { DmsTab } from './DmsTab'
import { ForumTab } from './ForumTab'
import { GroupsTab } from './GroupsTab'
import { OverviewTab } from './OverviewTab'
import type {
  AdminDMThread,
  AdminNavTab,
  AdminOverview,
  PendingDangerAction,
  RemoteAccount,
  RemoteDirectMessage,
  RemoteForumBoard,
  RemoteForumComment,
  RemoteForumPost,
  RemoteForumPostDetail,
  RemoteGroup,
  RemoteGroupMessage,
  RemoteSessionInfo,
  ServerSettings,
} from './types'

type AdminWorkspaceProps = {
  client: DirectClient | null
  session: RemoteSessionInfo | null
  onSessionChange: (next: RemoteSessionInfo) => void
}

function errMsg(err: unknown, fallback: string): string {
  return String((err as { message?: string })?.message || err || fallback)
}

const NAV_ITEMS: Array<{ id: AdminNavTab; label: string }> = [
  { id: 'overview', label: '总览设置' },
  { id: 'accounts', label: '账号治理' },
  { id: 'groups', label: '群聊审计' },
  { id: 'dms', label: '私信审计' },
  { id: 'forum', label: '论坛治理' },
]

export function AdminWorkspace({ client, session, onSessionChange }: AdminWorkspaceProps) {
  const toast = useToast()
  const [tab, setTab] = React.useState<AdminNavTab>('overview')
  const [busy, setBusy] = React.useState(false)
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null)
  const [dangerAction, setDangerAction] = React.useState<PendingDangerAction | null>(null)

  const [overview, setOverview] = React.useState<AdminOverview | null>(null)
  const [accounts, setAccounts] = React.useState<RemoteAccount[]>([])
  const [groups, setGroups] = React.useState<RemoteGroup[]>([])
  const [selectedGroupId, setSelectedGroupId] = React.useState<string | null>(null)
  const [groupMessages, setGroupMessages] = React.useState<RemoteGroupMessage[]>([])
  const [dmThreads, setDmThreads] = React.useState<AdminDMThread[]>([])
  const [selectedDMPair, setSelectedDMPair] = React.useState<{ a: string; b: string } | null>(null)
  const [dmMessages, setDmMessages] = React.useState<RemoteDirectMessage[]>([])
  const [boards, setBoards] = React.useState<RemoteForumBoard[]>([])
  const [posts, setPosts] = React.useState<RemoteForumPost[]>([])
  const [selectedBoardId, setSelectedBoardId] = React.useState('')
  const [postDetail, setPostDetail] = React.useState<RemoteForumPostDetail | null>(null)

  const runBusy = async <T,>(fn: () => Promise<T>, failLabel: string): Promise<T | null> => {
    setBusy(true)
    try {
      return await fn()
    } catch (error) {
      toast.show(errMsg(error, failLabel), 'error')
      return null
    } finally {
      setBusy(false)
    }
  }

  const loadOverview = async () => {
    if (!client) return
    const next = await runBusy(() => client.request<AdminOverview>('linkdesk.remote.overview'), '加载概览失败')
    if (next) setOverview(next)
  }

  const loadAccounts = async () => {
    if (!client) return
    const next = await runBusy(() => client.request<RemoteAccount[]>('linkdesk.remote.accounts.list'), '加载账号失败')
    if (next) setAccounts(next)
  }

  const loadGroups = async () => {
    if (!client) return
    const next = await runBusy(() => client.request<RemoteGroup[]>('linkdesk.remote.groups.list'), '加载群聊失败')
    if (next) setGroups(next)
  }

  const loadGroupMessages = async (groupId: string) => {
    if (!client) return
    setSelectedGroupId(groupId)
    const next = await runBusy(
      () => client.request<RemoteGroupMessage[]>('linkdesk.remote.groups.messages', { groupId }),
      '读取群消息失败',
    )
    if (next) setGroupMessages(next)
  }

  const loadDMs = async () => {
    if (!client) return
    const next = await runBusy(() => client.request<AdminDMThread[]>('linkdesk.remote.dms.list'), '加载私信列表失败')
    if (next) setDmThreads(next)
  }

  const loadDMThread = async (a: string, b: string) => {
    if (!client) return
    setSelectedDMPair({ a, b })
    const next = await runBusy(
      () => client.request<RemoteDirectMessage[]>('linkdesk.remote.dms.read', { a, b }),
      '读取私信失败',
    )
    if (next) setDmMessages(next)
  }

  const loadForum = async (boardId: string) => {
    if (!client) return
    setSelectedBoardId(boardId)
    const result = await runBusy(async () => {
      const [nextBoards, nextPosts] = await Promise.all([
        client.request<RemoteForumBoard[]>('linkdesk.remote.forum.boards'),
        client.request<RemoteForumPost[]>('linkdesk.remote.forum.posts', { boardId }),
      ])
      return { nextBoards, nextPosts }
    }, '加载论坛数据失败')
    if (result) {
      setBoards(result.nextBoards)
      setPosts(result.nextPosts)
    }
  }

  const loadPostDetail = async (postId: string) => {
    if (!client) return
    const next = await runBusy(
      () => client.request<RemoteForumPostDetail>('linkdesk.remote.forum.post.read', { postId }),
      '读取帖子详情失败',
    )
    if (next) setPostDetail(next)
  }

  const switchTab = async (nextTab: AdminNavTab) => {
    setOpenMenuId(null)
    setTab(nextTab)
    if (nextTab === 'overview') await loadOverview()
    if (nextTab === 'accounts') await loadAccounts()
    if (nextTab === 'groups') await loadGroups()
    if (nextTab === 'dms') await loadDMs()
    if (nextTab === 'forum') await loadForum(selectedBoardId)
  }

  const handleLogin = async (payload: {
    serverUrl: string
    serverKey: string
    username: string
    password: string
  }) => {
    if (!client) return
    const next = await runBusy(
      () => client.request<RemoteSessionInfo>('linkdesk.remote.login', payload),
      '管理员登录失败',
    )
    if (!next) return
    onSessionChange(next)
    toast.show(`管理员 ${next.account?.username ?? ''} 已登录`, 'success')
    await loadOverview()
  }

  const handleLogout = async () => {
    if (!client) return
    const next = await runBusy(() => client.request<RemoteSessionInfo>('linkdesk.remote.logout'), '登出失败')
    if (!next) return
    onSessionChange(next)
    setOverview(null)
    setAccounts([])
    setGroups([])
    setGroupMessages([])
    setDmThreads([])
    setDmMessages([])
    setBoards([])
    setPosts([])
    setPostDetail(null)
    toast.show('已退出管理员会话', 'info')
  }

  const confirmDanger = () => {
    if (!dangerAction) return
    const current = dangerAction
    void (async () => {
      await runBusy(current.execute, '执行操作失败')
      setDangerAction(null)
    })()
  }

  if (!session?.connected) {
    return <AdminLoginView initialSession={session} busy={busy} onLogin={handleLogin} />
  }

  return (
    <section
      className="linkdesk-workspace"
      aria-label="eucli-link 管理控制台"
      onClick={() => { if (openMenuId) setOpenMenuId(null) }}
    >
      <aside className="linkdesk-sidebar">
        <div className="linkdesk-brand-block">
          <strong className="linkdesk-brand-name">eucli-link</strong>
          <span className="linkdesk-row-meta">管理员 @{session.account?.username}</span>
        </div>

        <nav className="linkdesk-nav" aria-label="管理导航">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              type="button"
              className={tab === item.id ? 'linkdesk-nav-item is-active' : 'linkdesk-nav-item'}
              onClick={() => { void switchTab(item.id) }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="linkdesk-sidebar-footer">
          <span className="linkdesk-row-meta">{session.serverUrl}</span>
          <button type="button" className="linkdesk-btn linkdesk-btn-ghost" onClick={() => { void handleLogout() }} disabled={busy}>
            退出登录
          </button>
        </div>
      </aside>

      <div className="linkdesk-stage">
        {tab === 'overview' ? (
          <OverviewTab
            key={overview ? `${overview.settings.siteName}-${overview.settings.allowSelfRegister}-${overview.settings.maxMessageLength}` : 'empty'}
            overview={overview}
            busy={busy}
            openMenuId={openMenuId}
            onToggleMenu={setOpenMenuId}
            onRefresh={loadOverview}
            onRequestDanger={setDangerAction}
            onSaveSettings={async patch => {
              if (!client) return
              const updated = await runBusy(
                () => client.request<ServerSettings>('linkdesk.remote.settings.update', patch),
                '保存服务端配置失败',
              )
              if (updated && overview) {
                setOverview({ ...overview, settings: updated })
                toast.show('服务端配置已保存', 'success')
              }
            }}
            onRotateKey={async () => {
              if (!client) return
              const rotated = await client.request<{ keyMasked: string }>('linkdesk.remote.key.rotate', { dryRun: false })
              if (overview) setOverview({ ...overview, keyMasked: rotated.keyMasked })
              toast.show(`接入密钥已轮换（${rotated.keyMasked}），视窗已自动同步`, 'success')
            }}
          />
        ) : null}

        {tab === 'accounts' ? (
          <AccountsTab
            accounts={accounts}
            busy={busy}
            openMenuId={openMenuId}
            onToggleMenu={setOpenMenuId}
            onRefresh={loadAccounts}
            onRequestDanger={setDangerAction}
            onCreateAdmin={async payload => {
              if (!client) return false
              const created = await runBusy(
                () => client.request<RemoteAccount>('linkdesk.remote.accounts.createAdmin', payload),
                '创建管理员失败',
              )
              if (!created) return false
              setAccounts(prev => [...prev, created])
              toast.show(`已创建管理员 @${created.username}`, 'success')
              return true
            }}
            onSetStatus={async (username, status) => {
              if (!client) return
              const updated = await runBusy(
                () => client.request<RemoteAccount>('linkdesk.remote.accounts.setStatus', { username, status }),
                '更新账号状态失败',
              )
              if (updated) {
                setAccounts(prev => patchAccountInList(prev, updated))
                toast.show(`账号 @${updated.username} 已${status === 'active' ? '启用' : '禁用'}`, 'success')
              }
            }}
            onDeleteAccount={async username => {
              if (!client) return
              await client.request('linkdesk.remote.accounts.delete', { username })
              setAccounts(prev => removeAccountFromList(prev, username))
              toast.show(`已删除账号 @${username}`, 'success')
            }}
          />
        ) : null}

        {tab === 'groups' ? (
          <GroupsTab
            groups={groups}
            selectedGroupId={selectedGroupId}
            messages={groupMessages}
            busy={busy}
            openMenuId={openMenuId}
            onToggleMenu={setOpenMenuId}
            onRefresh={loadGroups}
            onSelectGroup={loadGroupMessages}
            onRequestDanger={setDangerAction}
            onCreateGroup={async payload => {
              if (!client) return false
              const created = await runBusy(
                () => client.request<RemoteGroup>('linkdesk.remote.groups.create', payload),
                '创建群聊失败',
              )
              if (!created) return false
              setGroups(prev => [...prev, created])
              toast.show(`已创建群聊「${created.name}」`, 'success')
              return true
            }}
            onSendMessage={async (groupId, content) => {
              if (!client) return false
              const msg = await runBusy(
                () => client.request<RemoteGroupMessage>('linkdesk.remote.groups.send', { groupId, content }),
                '发送群消息失败',
              )
              if (!msg) return false
              const next = appendGroupMessage(groups, groupMessages, msg)
              setGroups(next.groups)
              setGroupMessages(next.messages)
              return true
            }}
            onDeleteGroup={async groupId => {
              if (!client) return
              await client.request('linkdesk.remote.groups.delete', { groupId })
              const next = removeGroupSelection(groups, selectedGroupId, groupId)
              setGroups(next.groups)
              setSelectedGroupId(next.selectedGroupId)
              if (next.selectedGroupId === null) setGroupMessages([])
              toast.show('已删除群聊', 'success')
            }}
          />
        ) : null}

        {tab === 'dms' ? (
          <DmsTab
            threads={dmThreads}
            selectedPair={selectedDMPair}
            messages={dmMessages}
            busy={busy}
            onRefresh={loadDMs}
            onSelectThread={loadDMThread}
            onSendDM={async (toUsername, content) => {
              if (!client) return false
              const sent = await runBusy(
                () => client.request<RemoteDirectMessage>('linkdesk.remote.dms.send', { toUsername, content }),
                '发送私信失败',
              )
              if (!sent) return false
              toast.show(`已发送私信给 @${toUsername}`, 'success')
              await loadDMs()
              return true
            }}
          />
        ) : null}

        {tab === 'forum' ? (
          <ForumTab
            boards={boards}
            posts={posts}
            selectedBoardId={selectedBoardId}
            postDetail={postDetail}
            busy={busy}
            openMenuId={openMenuId}
            onToggleMenu={setOpenMenuId}
            onRefresh={loadForum}
            onSelectBoard={loadForum}
            onReadPost={loadPostDetail}
            onRequestDanger={setDangerAction}
            onCreateBoard={async (name, description) => {
              if (!client) return false
              const created = await runBusy(
                () => client.request<RemoteForumBoard>('linkdesk.remote.forum.board.create', { name, description }),
                '创建板块失败',
              )
              if (!created) return false
              setBoards(prev => [...prev, created])
              toast.show(`已开启板块「${created.name}」`, 'success')
              return true
            }}
            onCreatePost={async (boardId, title, content) => {
              if (!client) return false
              const created = await runBusy(
                () => client.request<RemoteForumPost>('linkdesk.remote.forum.post.create', { boardId, title, content }),
                '发帖失败',
              )
              if (!created) return false
              setPosts(prev => [created, ...prev])
              toast.show(`已发布帖子「${created.title}」`, 'success')
              return true
            }}
            onCreateComment={async (postId, content) => {
              if (!client) return false
              const created = await runBusy(
                () => client.request<RemoteForumComment>('linkdesk.remote.forum.comment.create', { postId, content }),
                '发表评论失败',
              )
              if (!created) return false
              setPostDetail(prev => appendCommentToDetail(prev, created))
              return true
            }}
            onCreateReply={async (commentId, content) => {
              if (!client) return false
              const created = await runBusy(
                () => client.request<RemoteForumComment>('linkdesk.remote.forum.reply.create', { commentId, content }),
                '发表回复失败',
              )
              if (!created) return false
              setPostDetail(prev => appendCommentToDetail(prev, created))
              return true
            }}
            onDeleteBoard={async boardId => {
              if (!client) return
              await client.request('linkdesk.remote.forum.board.delete', { boardId })
              const cleaned = removeBoardAndPosts(boards, posts, boardId)
              setBoards(cleaned.boards)
              setPosts(cleaned.posts)
              if (postDetail?.post.boardId === boardId) setPostDetail(null)
              toast.show('已删除板块', 'success')
            }}
            onDeletePost={async postId => {
              if (!client) return
              await client.request('linkdesk.remote.forum.post.delete', { postId })
              setPosts(prev => prev.filter(p => p.id !== postId))
              if (postDetail?.post.id === postId) setPostDetail(null)
              toast.show('已删除帖子', 'success')
            }}
            onDeleteComment={async commentId => {
              if (!client) return
              await client.request('linkdesk.remote.forum.comment.delete', { commentId })
              setPostDetail(prev => removeCommentFromDetail(prev, commentId))
              toast.show('已删除评论', 'success')
            }}
          />
        ) : null}
      </div>

      <ConfirmModal
        action={dangerAction}
        busy={busy}
        onCancel={() => setDangerAction(null)}
        onConfirm={confirmDanger}
      />
    </section>
  )
}

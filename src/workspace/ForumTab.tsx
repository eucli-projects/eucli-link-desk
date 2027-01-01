import * as React from 'react'
import { IconClose } from '../components/Icons'
import { MoreActionMenu } from './ConfirmModal'
import type {
  PendingDangerAction,
  RemoteForumBoard,
  RemoteForumPost,
  RemoteForumPostDetail,
} from './types'

type ForumTabProps = {
  boards: RemoteForumBoard[]
  posts: RemoteForumPost[]
  selectedBoardId: string
  postDetail: RemoteForumPostDetail | null
  busy: boolean
  openMenuId: string | null
  onToggleMenu: (id: string | null) => void
  onRefresh: (boardId: string) => Promise<void>
  onSelectBoard: (boardId: string) => Promise<void>
  onReadPost: (postId: string) => Promise<void>
  onCreateBoard: (name: string, description: string) => Promise<boolean>
  onCreatePost: (boardId: string, title: string, content: string) => Promise<boolean>
  onCreateComment: (postId: string, content: string) => Promise<boolean>
  onCreateReply: (commentId: string, content: string) => Promise<boolean>
  onDeleteBoard: (boardId: string) => Promise<void>
  onDeletePost: (postId: string) => Promise<void>
  onDeleteComment: (commentId: string) => Promise<void>
  onRequestDanger: (action: PendingDangerAction) => void
}

export function ForumTab(props: ForumTabProps) {
  const {
    boards,
    posts,
    selectedBoardId,
    postDetail,
    busy,
    openMenuId,
    onToggleMenu,
    onRefresh,
    onSelectBoard,
    onReadPost,
    onCreateBoard,
    onCreatePost,
    onCreateComment,
    onCreateReply,
    onDeleteBoard,
    onDeletePost,
    onDeleteComment,
    onRequestDanger,
  } = props

  const [boardModal, setBoardModal] = React.useState(false)
  const [boardName, setBoardName] = React.useState('')
  const [boardDesc, setBoardDesc] = React.useState('')

  const [postModal, setPostModal] = React.useState(false)
  const [postBoardId, setPostBoardId] = React.useState('')
  const [postTitle, setPostTitle] = React.useState('')
  const [postContent, setPostContent] = React.useState('')

  const [commentText, setCommentText] = React.useState('')
  const [replyTargetId, setReplyTargetId] = React.useState<string | null>(null)
  const [replyText, setReplyText] = React.useState('')

  const submitBoard = () => {
    void (async () => {
      const ok = await onCreateBoard(boardName, boardDesc)
      if (ok) {
        setBoardName('')
        setBoardDesc('')
        setBoardModal(false)
      }
    })()
  }

  const submitPost = () => {
    const targetBoard = postBoardId || selectedBoardId || boards[0]?.id || ''
    void (async () => {
      const ok = await onCreatePost(targetBoard, postTitle, postContent)
      if (ok) {
        setPostTitle('')
        setPostContent('')
        setPostModal(false)
      }
    })()
  }

  const submitComment = (event: React.FormEvent) => {
    event.preventDefault()
    if (!postDetail || !commentText.trim()) return
    void (async () => {
      const ok = await onCreateComment(postDetail.post.id, commentText)
      if (ok) setCommentText('')
    })()
  }

  const submitReply = (commentId: string) => {
    if (!replyText.trim()) return
    void (async () => {
      const ok = await onCreateReply(commentId, replyText)
      if (ok) {
        setReplyText('')
        setReplyTargetId(null)
      }
    })()
  }

  return (
    <div className="linkdesk-split-pane">
      <div className="linkdesk-split-list">
        <div className="linkdesk-section-head">
          <div>
            <h2 className="linkdesk-section-title">论坛板块与帖子</h2>
            <p className="linkdesk-section-sub">{boards.length} 板块 · {posts.length} 帖子</p>
          </div>
          <div className="linkdesk-head-actions">
            <button type="button" className="linkdesk-btn linkdesk-btn-ghost" onClick={() => { void onRefresh(selectedBoardId) }} disabled={busy}>
              刷新
            </button>
            <button type="button" className="linkdesk-btn linkdesk-btn-ghost" onClick={() => setBoardModal(true)} disabled={busy}>
              开版
            </button>
            <button
              type="button"
              className="linkdesk-btn linkdesk-btn-primary"
              onClick={() => {
                setPostBoardId(selectedBoardId || boards[0]?.id || '')
                setPostModal(true)
              }}
              disabled={busy || boards.length === 0}
            >
              发帖
            </button>
          </div>
        </div>

        <div className="linkdesk-chip-row">
          <button
            type="button"
            className={selectedBoardId === '' ? 'linkdesk-chip is-active' : 'linkdesk-chip'}
            onClick={() => { void onSelectBoard('') }}
          >
            全部板块
          </button>
          {boards.map(b => (
            <div key={b.id} className="linkdesk-chip-wrap">
              <button
                type="button"
                className={selectedBoardId === b.id ? 'linkdesk-chip is-active' : 'linkdesk-chip'}
                onClick={() => { void onSelectBoard(b.id) }}
              >
                {b.name} ({b.postCount})
              </button>
              <MoreActionMenu
                menuId={`brd-${b.id}`}
                openMenuId={openMenuId}
                onToggle={onToggleMenu}
                label={`管理板块 ${b.name}`}
                items={[
                  {
                    label: '删除板块',
                    danger: true,
                    disabled: busy,
                    onSelect: () =>
                      onRequestDanger({
                        title: '确认删除论坛板块',
                        targetLabel: `${b.name} (${b.id})`,
                        consequence: '删除板块将级联删除其名下全部帖子与评论，不可恢复。',
                        confirmLabel: '确认删除',
                        execute: () => onDeleteBoard(b.id),
                      }),
                  },
                ]}
              />
            </div>
          ))}
        </div>

        <div className="linkdesk-list-stack">
          {posts.map(p => (
            <div
              key={p.id}
              className={postDetail?.post.id === p.id ? 'linkdesk-select-card is-active' : 'linkdesk-select-card'}
              onClick={() => { void onReadPost(p.id) }}
            >
              <div className="linkdesk-row-main">
                <strong>{p.title}</strong>
                <p className="linkdesk-row-meta">
                  [{p.boardName}] @{p.authorUsername} · {p.commentCount} 评论
                </p>
              </div>
              <MoreActionMenu
                menuId={`pst-${p.id}`}
                openMenuId={openMenuId}
                onToggle={onToggleMenu}
                label={`管理帖子 ${p.title}`}
                items={[
                  {
                    label: '删除帖子',
                    danger: true,
                    disabled: busy,
                    onSelect: () =>
                      onRequestDanger({
                        title: '确认删除帖子',
                        targetLabel: `${p.title} (${p.id})`,
                        consequence: '帖子及其下所有评论与楼中楼回复将被永久移除。',
                        confirmLabel: '确认删除',
                        execute: () => onDeletePost(p.id),
                      }),
                  },
                ]}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="linkdesk-split-detail">
        {postDetail ? (
          <>
            <div className="linkdesk-detail-head">
              <div>
                <h3 className="linkdesk-card-title">{postDetail.post.title}</h3>
                <p className="linkdesk-section-sub">
                  [{postDetail.post.boardName}] {postDetail.post.authorDisplayName} (@{postDetail.post.authorUsername})
                </p>
              </div>
            </div>
            <div className="linkdesk-message-feed">
              <article className="linkdesk-surface-card">
                <p className="linkdesk-msg-body">{postDetail.post.content}</p>
              </article>
              {postDetail.comments.map(cmt => (
                <article key={cmt.id} className="linkdesk-msg-card">
                  <div className="linkdesk-comment-head">
                    <div className="linkdesk-row-title-line">
                      <strong>{cmt.authorDisplayName}</strong>
                      <span className="linkdesk-mono">@{cmt.authorUsername}</span>
                    </div>
                    <div className="linkdesk-head-actions">
                      <button
                        type="button"
                        className="linkdesk-btn linkdesk-btn-ghost"
                        onClick={() => setReplyTargetId(replyTargetId === cmt.id ? null : cmt.id)}
                      >
                        回复
                      </button>
                      <MoreActionMenu
                        menuId={`cmt-${cmt.id}`}
                        openMenuId={openMenuId}
                        onToggle={onToggleMenu}
                        label="管理评论"
                        items={[
                          {
                            label: '删除评论',
                            danger: true,
                            disabled: busy,
                            onSelect: () =>
                              onRequestDanger({
                                title: '确认删除评论',
                                targetLabel: `@${cmt.authorUsername} 的评论 (${cmt.id})`,
                                consequence: '该评论及其下楼中楼回复将被永久移除。',
                                confirmLabel: '确认删除',
                                execute: () => onDeleteComment(cmt.id),
                              }),
                          },
                        ]}
                      />
                    </div>
                  </div>
                  <p className="linkdesk-msg-body">{cmt.content}</p>

                  {(cmt.replies ?? []).map(rep => (
                    <div key={rep.id} className="linkdesk-reply-card">
                      <div className="linkdesk-comment-head">
                        <div className="linkdesk-row-title-line">
                          <strong>{rep.authorDisplayName}</strong>
                          <span className="linkdesk-mono">@{rep.authorUsername}</span>
                        </div>
                        <MoreActionMenu
                          menuId={`rep-${rep.id}`}
                          openMenuId={openMenuId}
                          onToggle={onToggleMenu}
                          label="管理回复"
                          items={[
                            {
                              label: '删除回复',
                              danger: true,
                              disabled: busy,
                              onSelect: () =>
                                onRequestDanger({
                                  title: '确认删除回复',
                                  targetLabel: `@${rep.authorUsername} 的回复 (${rep.id})`,
                                  consequence: '该条回复将被永久移除。',
                                  confirmLabel: '确认删除',
                                  execute: () => onDeleteComment(rep.id),
                                }),
                            },
                          ]}
                        />
                      </div>
                      <p className="linkdesk-msg-body">{rep.content}</p>
                    </div>
                  ))}

                  {replyTargetId === cmt.id ? (
                    <div className="linkdesk-composer">
                      <input
                        type="text"
                        value={replyText}
                        onChange={e => setReplyText(e.target.value)}
                        placeholder={`回复 @${cmt.authorUsername}…`}
                      />
                      <button
                        type="button"
                        className="linkdesk-btn linkdesk-btn-primary"
                        onClick={() => submitReply(cmt.id)}
                        disabled={busy || !replyText.trim()}
                      >
                        提交回复
                      </button>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
            <form className="linkdesk-composer" onSubmit={submitComment}>
              <input
                type="text"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="发表跟帖评论…"
              />
              <button type="submit" className="linkdesk-btn linkdesk-btn-primary" disabled={busy || !commentText.trim()}>
                评论
              </button>
            </form>
          </>
        ) : (
          <p className="linkdesk-empty-hint">选择左侧帖子阅读完整讨论与楼中楼回复</p>
        )}
      </div>

      {boardModal ? (
        <div className="linkdesk-modal-backdrop" role="presentation" onClick={() => setBoardModal(false)}>
          <div className="linkdesk-sheet-modal" role="dialog" aria-modal="true" aria-label="开启论坛板块" onClick={e => e.stopPropagation()}>
            <div className="linkdesk-modal-header">
              <h3 className="linkdesk-modal-title">开启论坛板块</h3>
              <div className="linkdesk-head-actions">
                <button type="button" className="linkdesk-btn linkdesk-btn-primary" onClick={submitBoard} disabled={busy}>
                  创建板块
                </button>
                <button type="button" className="reference-icon-button" aria-label="关闭弹窗" onClick={() => setBoardModal(false)}>
                  <IconClose />
                </button>
              </div>
            </div>
            <div className="linkdesk-sheet-body">
              <label className="linkdesk-field">
                <span>板块名称</span>
                <input type="text" value={boardName} onChange={e => setBoardName(e.target.value)} />
              </label>
              <label className="linkdesk-field">
                <span>板块描述（可选）</span>
                <textarea rows={3} value={boardDesc} onChange={e => setBoardDesc(e.target.value)} />
              </label>
            </div>
          </div>
        </div>
      ) : null}

      {postModal ? (
        <div className="linkdesk-modal-backdrop" role="presentation" onClick={() => setPostModal(false)}>
          <div className="linkdesk-sheet-modal" role="dialog" aria-modal="true" aria-label="发布公共帖子" onClick={e => e.stopPropagation()}>
            <div className="linkdesk-modal-header">
              <h3 className="linkdesk-modal-title">发布公共帖子</h3>
              <div className="linkdesk-head-actions">
                <button type="button" className="linkdesk-btn linkdesk-btn-primary" onClick={submitPost} disabled={busy}>
                  发布
                </button>
                <button type="button" className="reference-icon-button" aria-label="关闭弹窗" onClick={() => setPostModal(false)}>
                  <IconClose />
                </button>
              </div>
            </div>
            <div className="linkdesk-sheet-body">
              <label className="linkdesk-field">
                <span>目标板块</span>
                <select value={postBoardId} onChange={e => setPostBoardId(e.target.value)}>
                  {boards.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
              <label className="linkdesk-field">
                <span>帖子标题</span>
                <input type="text" value={postTitle} onChange={e => setPostTitle(e.target.value)} />
              </label>
              <label className="linkdesk-field">
                <span>正文</span>
                <textarea rows={6} value={postContent} onChange={e => setPostContent(e.target.value)} />
              </label>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

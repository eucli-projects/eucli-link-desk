import * as React from 'react'
import type { AdminDMThread, RemoteDirectMessage } from './types'

type DmsTabProps = {
  threads: AdminDMThread[]
  selectedPair: { a: string; b: string } | null
  messages: RemoteDirectMessage[]
  busy: boolean
  onRefresh: () => Promise<void>
  onSelectThread: (a: string, b: string) => Promise<void>
  onSendDM: (toUsername: string, content: string) => Promise<boolean>
}

export function DmsTab(props: DmsTabProps) {
  const { threads, selectedPair, messages, busy, onRefresh, onSelectThread, onSendDM } = props
  const [toUser, setToUser] = React.useState('')
  const [content, setContent] = React.useState('')

  const submitDM = (event: React.FormEvent) => {
    event.preventDefault()
    if (!toUser.trim() || !content.trim()) return
    void (async () => {
      const ok = await onSendDM(toUser.trim(), content)
      if (ok) setContent('')
    })()
  }

  return (
    <div className="linkdesk-split-pane">
      <div className="linkdesk-split-list">
        <div className="linkdesk-section-head">
          <div>
            <h2 className="linkdesk-section-title">私信全局审计</h2>
            <p className="linkdesk-section-sub">共 {threads.length} 组私信会话</p>
          </div>
          <button type="button" className="linkdesk-btn linkdesk-btn-ghost" onClick={() => { void onRefresh() }} disabled={busy}>
            刷新
          </button>
        </div>

        <div className="linkdesk-list-stack">
          {threads.map(th => {
            const key = `${th.accountAId}:${th.accountBId}`
            const isSelected =
              selectedPair?.a === th.accountAUsername && selectedPair?.b === th.accountBUsername
            return (
              <div
                key={key}
                className={isSelected ? 'linkdesk-select-card is-active' : 'linkdesk-select-card'}
                onClick={() => { void onSelectThread(th.accountAUsername, th.accountBUsername) }}
              >
                <div className="linkdesk-row-main">
                  <strong>@{th.accountAUsername} ↔ @{th.accountBUsername}</strong>
                  <p className="linkdesk-row-meta">{th.messageCount} 条 · {th.lastMessage}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="linkdesk-split-detail">
        <div className="linkdesk-detail-head">
          <h3 className="linkdesk-card-title">
            {selectedPair ? `@${selectedPair.a} ↔ @${selectedPair.b}` : '选择左侧私信会话查看详情'}
          </h3>
        </div>
        <div className="linkdesk-message-feed">
          {messages.length === 0 ? (
            <p className="linkdesk-empty-hint">暂无私信记录</p>
          ) : (
            messages.map(m => (
              <article key={m.id} className="linkdesk-msg-card">
                <div className="linkdesk-row-title-line">
                  <strong>@{m.fromUsername} → @{m.toUsername}</strong>
                  <span className="linkdesk-row-meta">#{m.seq}</span>
                </div>
                <p className="linkdesk-msg-body">{m.content}</p>
              </article>
            ))
          )}
        </div>
        <form className="linkdesk-composer linkdesk-composer-dm" onSubmit={submitDM}>
          <input
            type="text"
            className="linkdesk-dm-target"
            value={toUser}
            onChange={e => setToUser(e.target.value)}
            placeholder="收件账号名"
          />
          <input
            type="text"
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="以管理员账号发送私信…"
          />
          <button type="submit" className="linkdesk-btn linkdesk-btn-primary" disabled={busy || !toUser.trim() || !content.trim()}>
            发送
          </button>
        </form>
      </div>
    </div>
  )
}

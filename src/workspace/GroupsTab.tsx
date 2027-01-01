import * as React from 'react'
import { IconClose } from '../components/Icons'
import { MoreActionMenu } from './ConfirmModal'
import type { PendingDangerAction, RemoteGroup, RemoteGroupMessage } from './types'

type GroupsTabProps = {
  groups: RemoteGroup[]
  selectedGroupId: string | null
  messages: RemoteGroupMessage[]
  busy: boolean
  openMenuId: string | null
  onToggleMenu: (id: string | null) => void
  onRefresh: () => Promise<void>
  onSelectGroup: (groupId: string) => Promise<void>
  onCreateGroup: (payload: { name: string; visibility: 'public' | 'private'; description: string }) => Promise<boolean>
  onSendMessage: (groupId: string, content: string) => Promise<boolean>
  onDeleteGroup: (groupId: string) => Promise<void>
  onRequestDanger: (action: PendingDangerAction) => void
}

export function GroupsTab(props: GroupsTabProps) {
  const {
    groups,
    selectedGroupId,
    messages,
    busy,
    openMenuId,
    onToggleMenu,
    onRefresh,
    onSelectGroup,
    onCreateGroup,
    onSendMessage,
    onDeleteGroup,
    onRequestDanger,
  } = props

  const [draft, setDraft] = React.useState('')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [groupName, setGroupName] = React.useState('')
  const [visibility, setVisibility] = React.useState<'public' | 'private'>('public')
  const [groupDesc, setGroupDesc] = React.useState('')

  const activeGroup = groups.find(g => g.id === selectedGroupId) ?? null

  const submitSend = (event: React.FormEvent) => {
    event.preventDefault()
    if (!activeGroup || !draft.trim()) return
    void (async () => {
      const ok = await onSendMessage(activeGroup.id, draft)
      if (ok) setDraft('')
    })()
  }

  const submitCreate = () => {
    void (async () => {
      const ok = await onCreateGroup({ name: groupName, visibility, description: groupDesc })
      if (ok) {
        setGroupName('')
        setGroupDesc('')
        setCreateOpen(false)
      }
    })()
  }

  return (
    <div className="linkdesk-split-pane">
      <div className="linkdesk-split-list">
        <div className="linkdesk-section-head">
          <div>
            <h2 className="linkdesk-section-title">全局群聊</h2>
            <p className="linkdesk-section-sub">含公开群与私密邀请群（{groups.length}）</p>
          </div>
          <div className="linkdesk-head-actions">
            <button type="button" className="linkdesk-btn linkdesk-btn-ghost" onClick={() => { void onRefresh() }} disabled={busy}>
              刷新
            </button>
            <button type="button" className="linkdesk-btn linkdesk-btn-primary" onClick={() => setCreateOpen(true)} disabled={busy}>
              建群
            </button>
          </div>
        </div>
        <div className="linkdesk-list-stack">
          {groups.map(g => (
            <div
              key={g.id}
              className={g.id === selectedGroupId ? 'linkdesk-select-card is-active' : 'linkdesk-select-card'}
              onClick={() => { void onSelectGroup(g.id) }}
            >
              <div className="linkdesk-row-main">
                <div className="linkdesk-row-title-line">
                  <strong>{g.name}</strong>
                  <span className={g.visibility === 'private' ? 'linkdesk-pill is-warning' : 'linkdesk-pill'}>
                    {g.visibility === 'private' ? '私密' : '公开'}
                  </span>
                </div>
                <p className="linkdesk-row-meta">
                  {g.memberCount} 成员 · {g.messageCount} 消息 · {g.id}
                </p>
              </div>
              <MoreActionMenu
                menuId={`grp-${g.id}`}
                openMenuId={openMenuId}
                onToggle={onToggleMenu}
                label={`管理群聊 ${g.name}`}
                items={[
                  {
                    label: '删除群聊',
                    danger: true,
                    disabled: busy,
                    onSelect: () =>
                      onRequestDanger({
                        title: '确认删除群聊',
                        targetLabel: `${g.name} (${g.id})`,
                        consequence: '删除群聊后，该群内全部历史消息将一并移除且无法恢复。',
                        confirmLabel: '确认删除',
                        execute: () => onDeleteGroup(g.id),
                      }),
                  },
                ]}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="linkdesk-split-detail">
        {activeGroup ? (
          <>
            <div className="linkdesk-detail-head">
              <div>
                <h3 className="linkdesk-card-title">{activeGroup.name}</h3>
                <p className="linkdesk-section-sub">
                  {activeGroup.visibility === 'private' ? '私密邀请群' : '公开群'} · {activeGroup.description || '暂无群描述'}
                </p>
              </div>
              <button type="button" className="linkdesk-btn linkdesk-btn-ghost" onClick={() => { void onSelectGroup(activeGroup.id) }} disabled={busy}>
                刷新消息
              </button>
            </div>
            <div className="linkdesk-message-feed">
              {messages.length === 0 ? (
                <p className="linkdesk-empty-hint">该群聊暂无消息</p>
              ) : (
                messages.map(m => (
                  <article key={m.id} className="linkdesk-msg-card">
                    <div className="linkdesk-row-title-line">
                      <strong>{m.senderDisplayName}</strong>
                      <span className="linkdesk-mono">@{m.senderUsername}</span>
                      <span className="linkdesk-row-meta">#{m.seq}</span>
                    </div>
                    <p className="linkdesk-msg-body">{m.content}</p>
                  </article>
                ))
              )}
            </div>
            <form className="linkdesk-composer" onSubmit={submitSend}>
              <input
                type="text"
                value={draft}
                onChange={e => setDraft(e.target.value)}
                placeholder="以当前管理员账号直接发言（支持 @账号名）…"
              />
              <button type="submit" className="linkdesk-btn linkdesk-btn-primary" disabled={busy || !draft.trim()}>
                发送
              </button>
            </form>
          </>
        ) : (
          <p className="linkdesk-empty-hint">请从左侧选择群聊查看消息或参与发言</p>
        )}
      </div>

      {createOpen ? (
        <div className="linkdesk-modal-backdrop" role="presentation" onClick={() => setCreateOpen(false)}>
          <div className="linkdesk-sheet-modal" role="dialog" aria-modal="true" aria-label="创建群聊" onClick={e => e.stopPropagation()}>
            <div className="linkdesk-modal-header">
              <h3 className="linkdesk-modal-title">创建群聊</h3>
              <div className="linkdesk-head-actions">
                <button type="button" className="linkdesk-btn linkdesk-btn-primary" onClick={submitCreate} disabled={busy}>
                  创建
                </button>
                <button type="button" className="reference-icon-button" aria-label="关闭弹窗" onClick={() => setCreateOpen(false)}>
                  <IconClose />
                </button>
              </div>
            </div>
            <div className="linkdesk-sheet-body">
              <label className="linkdesk-field">
                <span>群名称</span>
                <input type="text" value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="输入群聊名称" />
              </label>
              <label className="linkdesk-field">
                <span>可见性</span>
                <select value={visibility} onChange={e => setVisibility(e.target.value === 'private' ? 'private' : 'public')}>
                  <option value="public">公开群（自由加入）</option>
                  <option value="private">私密邀请群（仅邀请加入）</option>
                </select>
              </label>
              <label className="linkdesk-field">
                <span>群描述（可选）</span>
                <textarea rows={3} value={groupDesc} onChange={e => setGroupDesc(e.target.value)} />
              </label>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

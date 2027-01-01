import * as React from 'react'
import { IconClose } from '../components/Icons'
import { MoreActionMenu } from './ConfirmModal'
import type { PendingDangerAction, RemoteAccount } from './types'

type AccountsTabProps = {
  accounts: RemoteAccount[]
  busy: boolean
  openMenuId: string | null
  onToggleMenu: (id: string | null) => void
  onRefresh: () => Promise<void>
  onCreateAdmin: (payload: {
    username: string
    password: string
    displayName: string
    bio: string
  }) => Promise<boolean>
  onSetStatus: (username: string, status: 'active' | 'disabled') => Promise<void>
  onDeleteAccount: (username: string) => Promise<void>
  onRequestDanger: (action: PendingDangerAction) => void
}

export function AccountsTab(props: AccountsTabProps) {
  const {
    accounts,
    busy,
    openMenuId,
    onToggleMenu,
    onRefresh,
    onCreateAdmin,
    onSetStatus,
    onDeleteAccount,
    onRequestDanger,
  } = props

  const [createOpen, setCreateOpen] = React.useState(false)
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [displayName, setDisplayName] = React.useState('')
  const [bio, setBio] = React.useState('')

  const submitCreate = () => {
    void (async () => {
      const ok = await onCreateAdmin({ username, password, displayName, bio })
      if (ok) {
        setUsername('')
        setPassword('')
        setDisplayName('')
        setBio('')
        setCreateOpen(false)
      }
    })()
  }

  return (
    <div className="linkdesk-pane-stack">
      <div className="linkdesk-section-head">
        <div>
          <h2 className="linkdesk-section-title">全员统一账号治理</h2>
          <p className="linkdesk-section-sub">共 {accounts.length} 个账号（不可变 ID 与可变展示昵称解耦）</p>
        </div>
        <div className="linkdesk-head-actions">
          <button type="button" className="linkdesk-btn linkdesk-btn-ghost" onClick={() => { void onRefresh() }} disabled={busy}>
            刷新
          </button>
          <button type="button" className="linkdesk-btn linkdesk-btn-primary" onClick={() => setCreateOpen(true)} disabled={busy}>
            新增管理员
          </button>
        </div>
      </div>

      <div className="linkdesk-list-stack">
        {accounts.map(acc => {
          const isDisabled = acc.status === 'disabled'
          return (
            <div key={acc.id} className="linkdesk-row-card">
              <div className="linkdesk-row-main">
                <div className="linkdesk-row-title-line">
                  <strong>{acc.displayName}</strong>
                  <span className="linkdesk-mono">@{acc.username}</span>
                  <span className={acc.role === 'admin' ? 'linkdesk-pill is-accent' : 'linkdesk-pill'}>
                    {acc.role === 'admin' ? '管理员' : '普通账号'}
                  </span>
                  {isDisabled ? <span className="linkdesk-pill is-danger">已禁用</span> : null}
                </div>
                <p className="linkdesk-row-meta">
                  ID: {acc.id} {acc.bio ? `· ${acc.bio}` : ''}
                </p>
              </div>
              <MoreActionMenu
                menuId={`acc-${acc.id}`}
                openMenuId={openMenuId}
                onToggle={onToggleMenu}
                label={`管理账号 ${acc.username}`}
                items={[
                  {
                    label: isDisabled ? '重新启用账号' : '禁用账号',
                    danger: !isDisabled,
                    disabled: busy,
                    onSelect: () => {
                      if (isDisabled) {
                        void onSetStatus(acc.username, 'active')
                        return
                      }
                      onRequestDanger({
                        title: '确认禁用账号',
                        targetLabel: `${acc.displayName} (@${acc.username})`,
                        consequence: '禁用后该账号当前会话立即失效，无法再发言或拉取消息。',
                        confirmLabel: '确认禁用',
                        execute: () => onSetStatus(acc.username, 'disabled'),
                      })
                    },
                  },
                  {
                    label: '删除账号',
                    danger: true,
                    disabled: busy,
                    onSelect: () =>
                      onRequestDanger({
                        title: '确认删除账号',
                        targetLabel: `${acc.displayName} (@${acc.username})`,
                        consequence: '账号与全部会话令牌将被永久清除（最后一名活跃管理员受保护不可删）。',
                        confirmLabel: '确认删除',
                        execute: () => onDeleteAccount(acc.username),
                      }),
                  },
                ]}
              />
            </div>
          )
        })}
      </div>

      {createOpen ? (
        <div className="linkdesk-modal-backdrop" role="presentation" onClick={() => setCreateOpen(false)}>
          <div className="linkdesk-sheet-modal" role="dialog" aria-modal="true" aria-label="新增管理员账号" onClick={e => e.stopPropagation()}>
            <div className="linkdesk-modal-header">
              <h3 className="linkdesk-modal-title">新增管理员账号</h3>
              <div className="linkdesk-head-actions">
                <button type="button" className="linkdesk-btn linkdesk-btn-primary" onClick={submitCreate} disabled={busy}>
                  {busy ? '创建中…' : '创建管理员'}
                </button>
                <button type="button" className="reference-icon-button" aria-label="关闭弹窗" onClick={() => setCreateOpen(false)}>
                  <IconClose />
                </button>
              </div>
            </div>
            <div className="linkdesk-sheet-body">
              <label className="linkdesk-field">
                <span>管理员账号名</span>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)} placeholder="仅字母数字点短横线下划线" />
              </label>
              <label className="linkdesk-field">
                <span>管理员密码（不少于 6 位）</span>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="输入管理员登录密码" />
              </label>
              <label className="linkdesk-field">
                <span>展示昵称（可选）</span>
                <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="默认与账号名一致" />
              </label>
              <label className="linkdesk-field">
                <span>简介（可选）</span>
                <textarea rows={3} value={bio} onChange={e => setBio(e.target.value)} placeholder="角色定位或备注" />
              </label>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

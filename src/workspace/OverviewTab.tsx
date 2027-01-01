import * as React from 'react'
import { MoreActionMenu } from './ConfirmModal'
import type { AdminOverview, PendingDangerAction } from './types'

type OverviewTabProps = {
  overview: AdminOverview | null
  busy: boolean
  openMenuId: string | null
  onToggleMenu: (id: string | null) => void
  onRefresh: () => Promise<void>
  onSaveSettings: (patch: {
    siteName: string
    allowSelfRegister: boolean
    maxMessageLength: number
  }) => Promise<void>
  onRequestDanger: (action: PendingDangerAction) => void
  onRotateKey: () => Promise<void>
}

export function OverviewTab(props: OverviewTabProps) {
  const {
    overview,
    busy,
    openMenuId,
    onToggleMenu,
    onRefresh,
    onSaveSettings,
    onRequestDanger,
    onRotateKey,
  } = props

  const [siteName, setSiteName] = React.useState(overview?.settings.siteName ?? 'eucli-link')
  const [allowReg, setAllowReg] = React.useState(overview?.settings.allowSelfRegister ?? true)
  const [maxLen, setMaxLen] = React.useState(String(overview?.settings.maxMessageLength ?? 8000))

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = Number.parseInt(maxLen, 10)
    void onSaveSettings({
      siteName,
      allowSelfRegister: allowReg,
      maxMessageLength: Number.isFinite(parsed) ? parsed : 8000,
    })
  }

  const metrics = overview
    ? [
        { label: '账号总数', value: overview.accountCount, hint: `管理员 ${overview.adminCount}` },
        { label: '活跃会话', value: overview.activeSessions, hint: '实时在线凭据' },
        { label: '群聊数', value: overview.groupCount, hint: `群消息 ${overview.messageCount}` },
        { label: '私信条数', value: overview.dmCount, hint: `未读信箱事件 ${overview.inboxCount}` },
        { label: '论坛板块', value: overview.boardCount, hint: `帖子 ${overview.postCount} · 评论 ${overview.commentCount}` },
      ]
    : []

  return (
    <div className="linkdesk-pane-stack">
      <div className="linkdesk-section-head">
        <div>
          <h2 className="linkdesk-section-title">服务端运行概览</h2>
          <p className="linkdesk-section-sub">
            {overview
              ? `${overview.service} ${overview.version} · 监听 ${overview.listen} · Key ${overview.keyMasked}`
              : '正在同步服务端快照'}
          </p>
        </div>
        <div className="linkdesk-head-actions">
          <button
            type="button"
            className="linkdesk-btn linkdesk-btn-ghost"
            onClick={() => { void onRefresh() }}
            disabled={busy}
          >
            刷新
          </button>
          <MoreActionMenu
            menuId="overview-more"
            openMenuId={openMenuId}
            onToggle={onToggleMenu}
            label="服务端高危操作"
            items={[
              {
                label: '轮换服务端接入密钥',
                danger: true,
                disabled: busy,
                onSelect: () =>
                  onRequestDanger({
                    title: '确认轮换服务端接入密钥',
                    targetLabel: overview?.keyMasked ?? '当前接入密钥',
                    consequence: '旧接入密钥会立即失效，所有未更新密钥的 elink / elink-adm 需重新配置新密钥；本视窗将自动同步新密钥。',
                    confirmLabel: '确认轮换',
                    execute: onRotateKey,
                  }),
              },
            ]}
          />
        </div>
      </div>

      <div className="linkdesk-metric-grid">
        {metrics.map(item => (
          <div key={item.label} className="linkdesk-metric-card">
            <span className="linkdesk-metric-label">{item.label}</span>
            <strong className="linkdesk-metric-value">{item.value}</strong>
            <span className="linkdesk-metric-hint">{item.hint}</span>
          </div>
        ))}
      </div>

      <form className="linkdesk-surface-card" onSubmit={handleSave}>
        <h3 className="linkdesk-card-title">服务端治理设置</h3>
        <div className="linkdesk-form-grid">
          <label className="linkdesk-field">
            <span>站点名称</span>
            <input type="text" value={siteName} onChange={e => setSiteName(e.target.value)} />
          </label>
          <label className="linkdesk-field">
            <span>单条消息最大字符数</span>
            <input type="number" min={64} max={100000} value={maxLen} onChange={e => setMaxLen(e.target.value)} />
          </label>
        </div>
        <label className="linkdesk-toggle-row">
          <input
            type="checkbox"
            checked={allowReg}
            onChange={e => setAllowReg(e.target.checked)}
          />
          <span>允许普通用户账号通过 elink 自助注册</span>
        </label>
        <div className="linkdesk-inline-actions">
          <button type="submit" className="linkdesk-btn linkdesk-btn-primary" disabled={busy}>
            保存服务端配置
          </button>
        </div>
      </form>
    </div>
  )
}

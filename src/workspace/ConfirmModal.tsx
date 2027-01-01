import { IconClose } from '../components/Icons'
import type { PendingDangerAction } from './types'

type ConfirmModalProps = {
  action: PendingDangerAction | null
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}

/** 二次确认弹窗：遵循单栏视野规范（仅保留顶部标题栏，动作紧贴正文内联，无独立底栏）。 */
export function ConfirmModal({ action, busy, onCancel, onConfirm }: ConfirmModalProps) {
  if (!action) return null
  return (
    <div className="linkdesk-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="linkdesk-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-label={action.title}
        onClick={event => event.stopPropagation()}
      >
        <div className="linkdesk-modal-header">
          <h3 className="linkdesk-modal-title">{action.title}</h3>
          <button
            type="button"
            className="reference-icon-button"
            aria-label="关闭确认窗"
            onClick={onCancel}
            disabled={busy}
          >
            <IconClose />
          </button>
        </div>
        <div className="linkdesk-confirm-body">
          <p className="linkdesk-confirm-target">目标：{action.targetLabel}</p>
          <p className="linkdesk-confirm-desc">{action.consequence}</p>
          <div className="linkdesk-inline-actions">
            <button
              type="button"
              className="linkdesk-btn linkdesk-btn-ghost"
              onClick={onCancel}
              disabled={busy}
            >
              取消
            </button>
            <button
              type="button"
              className="linkdesk-btn linkdesk-btn-danger"
              onClick={onConfirm}
              disabled={busy}
            >
              {busy ? '处理中…' : action.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export type MoreMenuItem = {
  label: string
  danger?: boolean
  disabled?: boolean
  onSelect: () => void
}

type MoreMenuProps = {
  menuId: string
  openMenuId: string | null
  onToggle: (id: string | null) => void
  items: MoreMenuItem[]
  label?: string
}

/** 破坏性操作统一收纳进次级 ⋯ 更多菜单，禁止直接外露于一级高频面。 */
export function MoreActionMenu({ menuId, openMenuId, onToggle, items, label }: MoreMenuProps) {
  const isOpen = openMenuId === menuId
  return (
    <div className="linkdesk-more-wrap">
      <button
        type="button"
        className="linkdesk-more-trigger"
        aria-label={label ?? '更多操作'}
        aria-expanded={isOpen}
        onClick={event => {
          event.stopPropagation()
          onToggle(isOpen ? null : menuId)
        }}
      >
        ⋯
      </button>
      {isOpen ? (
        <div className="linkdesk-more-menu" role="menu" onClick={event => event.stopPropagation()}>
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={item.danger ? 'linkdesk-more-item is-danger' : 'linkdesk-more-item'}
              onClick={() => {
                onToggle(null)
                item.onSelect()
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

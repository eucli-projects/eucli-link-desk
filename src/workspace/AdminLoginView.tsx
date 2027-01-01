import * as React from 'react'
import type { RemoteSessionInfo } from './types'

type AdminLoginViewProps = {
  initialSession: RemoteSessionInfo | null
  busy: boolean
  onLogin: (payload: {
    serverUrl: string
    serverKey: string
    username: string
    password: string
  }) => Promise<void>
}

export function AdminLoginView({ initialSession, busy, onLogin }: AdminLoginViewProps) {
  const [serverUrl, setServerUrl] = React.useState(
    initialSession?.serverUrl || 'http://127.0.0.1:18490',
  )
  const [serverKey, setServerKey] = React.useState('')
  const [username, setUsername] = React.useState(initialSession?.lastUsername || '')
  const [password, setPassword] = React.useState('')

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void onLogin({ serverUrl, serverKey, username, password })
  }

  return (
    <section className="linkdesk-login-shell" aria-label="管理员登录">
      <form className="linkdesk-login-card" onSubmit={handleSubmit}>
        <div className="linkdesk-login-header">
          <span className="linkdesk-badge">仅限管理员登录</span>
          <h1 className="linkdesk-login-title">eucli-link 管理视窗</h1>
          <p className="linkdesk-login-sub">
            单向对接 eucli-link 核心服务：查看全局群聊、私信与论坛动态，并执行管理员治理操作。
          </p>
        </div>

        <label className="linkdesk-field">
          <span>服务端地址</span>
          <input
            type="text"
            value={serverUrl}
            onChange={e => setServerUrl(e.target.value)}
            placeholder="http://127.0.0.1:18490"
            autoComplete="url"
          />
        </label>

        <label className="linkdesk-field">
          <span>
            服务端接入 Key
            {initialSession?.keyConfigured ? `（已保存 ${initialSession.keyMasked}，留空沿用）` : ''}
          </span>
          <input
            type="password"
            value={serverKey}
            onChange={e => setServerKey(e.target.value)}
            placeholder={initialSession?.keyConfigured ? '留空沿用已保存接入 Key' : '粘贴 eucli-link 接入密钥'}
            autoComplete="off"
          />
        </label>

        <label className="linkdesk-field">
          <span>管理员账号</span>
          <input
            type="text"
            value={username}
            onChange={e => setUsername(e.target.value)}
            placeholder="例如 boss"
            autoComplete="username"
          />
        </label>

        <label className="linkdesk-field">
          <span>管理员密码</span>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="输入手动注册的管理员密码"
            autoComplete="current-password"
          />
        </label>

        <div className="linkdesk-inline-actions">
          <button type="submit" className="linkdesk-btn linkdesk-btn-primary" disabled={busy}>
            {busy ? '验证连接中…' : '登录管理视窗'}
          </button>
        </div>
      </form>
    </section>
  )
}

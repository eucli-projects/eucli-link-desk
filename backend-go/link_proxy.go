package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	remoteConfigFile       = "remote-link.json"
	remoteDialTimeout      = 2 * time.Second
	remoteRequestTimeout   = 15 * time.Second
	remoteIdleConnTimeout  = 60 * time.Second
	remoteMaxResponseBytes = 8 * 1024 * 1024
	linkSessionHeader      = "X-Link-Session"
)

type savedRemoteConfig struct {
	ServerURL    string `json:"serverUrl"`
	ServerKey    string `json:"serverKey"`
	LastUsername string `json:"lastUsername,omitempty"`
}

type remoteAccount struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"displayName"`
	Bio         string `json:"bio,omitempty"`
	Role        string `json:"role"`
	Status      string `json:"status"`
	CreatedAt   string `json:"createdAt"`
	UpdatedAt   string `json:"updatedAt"`
}

type remoteSessionState struct {
	ServerURL string
	ServerKey string
	Token     string
	Account   *remoteAccount
}

type remoteProxy struct {
	dataDir    string
	httpClient *http.Client
	session    remoteSessionState
}

func newRemoteProxy(dataDir string) *remoteProxy {
	dialer := &net.Dialer{Timeout: remoteDialTimeout}
	transport := &http.Transport{
		DialContext:         dialer.DialContext,
		TLSHandshakeTimeout: remoteDialTimeout,
		IdleConnTimeout:     remoteIdleConnTimeout,
	}
	return &remoteProxy{
		dataDir:    dataDir,
		httpClient: &http.Client{Transport: transport},
	}
}

func (p *remoteProxy) loadSaved() savedRemoteConfig {
	var cfg savedRemoteConfig
	raw, err := os.ReadFile(filepath.Join(p.dataDir, remoteConfigFile))
	if err != nil {
		return cfg
	}
	_ = json.Unmarshal(raw, &cfg)
	return cfg
}

func (p *remoteProxy) saveConfig(cfg savedRemoteConfig) error {
	raw, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	target := filepath.Join(p.dataDir, remoteConfigFile)
	tmp := target + ".tmp"
	if err := os.WriteFile(tmp, append(raw, '\n'), 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, target)
}

func maskRemoteKey(key string) string {
	trimmed := strings.TrimSpace(key)
	if trimmed == "" {
		return ""
	}
	if len(trimmed) <= 4 {
		return "****"
	}
	return "****" + trimmed[len(trimmed)-4:]
}

func normalizeServerURL(raw string) (string, error) {
	clean := strings.TrimRight(strings.TrimSpace(raw), "/")
	parsed, err := url.Parse(clean)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return "", errors.New("服务端地址须为合法 http:// 或 https:// 地址")
	}
	return clean, nil
}

func (p *remoteProxy) sessionInfo() map[string]any {
	saved := p.loadSaved()
	serverURL := p.session.ServerURL
	if serverURL == "" {
		serverURL = saved.ServerURL
	}
	key := p.session.ServerKey
	if key == "" {
		key = saved.ServerKey
	}
	return map[string]any{
		"connected":     p.session.Token != "" && p.session.Account != nil,
		"serverUrl":     serverURL,
		"keyConfigured": strings.TrimSpace(key) != "",
		"keyMasked":     maskRemoteKey(key),
		"lastUsername":  saved.LastUsername,
		"account":       p.session.Account,
	}
}

func (p *remoteProxy) dispatch(method string, params json.RawMessage) (any, error) {
	switch method {
	case "linkdesk.remote.session":
		return p.sessionInfo(), nil
	case "linkdesk.remote.login":
		return p.handleLogin(params)
	case "linkdesk.remote.logout":
		return p.handleLogout()
	case "linkdesk.remote.overview":
		return p.callJSON(http.MethodGet, "/api/v1/admin/overview", nil)
	case "linkdesk.remote.settings.update":
		return p.forwardJSON(http.MethodPatch, "/api/v1/admin/settings", params)
	case "linkdesk.remote.key.rotate":
		return p.handleKeyRotate(params)
	case "linkdesk.remote.accounts.list":
		return p.callJSON(http.MethodGet, "/api/v1/admin/accounts", nil)
	case "linkdesk.remote.accounts.createAdmin":
		return p.forwardJSON(http.MethodPost, "/api/v1/admin/accounts/admin", params)
	case "linkdesk.remote.accounts.setStatus":
		return p.handleAccountStatus(params)
	case "linkdesk.remote.accounts.delete":
		return p.handleDeleteByField(params, "username", "/api/v1/admin/accounts/")
	default:
		return p.dispatchContent(method, params)
	}
}

func (p *remoteProxy) dispatchContent(method string, params json.RawMessage) (any, error) {
	switch method {
	case "linkdesk.remote.groups.list":
		return p.callJSON(http.MethodGet, "/api/v1/admin/groups", nil)
	case "linkdesk.remote.groups.create":
		return p.forwardJSON(http.MethodPost, "/api/v1/groups", params)
	case "linkdesk.remote.groups.messages":
		return p.handleGroupMessages(params)
	case "linkdesk.remote.groups.send":
		return p.handleGroupSend(params)
	case "linkdesk.remote.groups.delete":
		return p.handleDeleteByField(params, "groupId", "/api/v1/admin/groups/")
	case "linkdesk.remote.dms.list":
		return p.callJSON(http.MethodGet, "/api/v1/admin/dms", nil)
	case "linkdesk.remote.dms.read":
		return p.handleDMRead(params)
	case "linkdesk.remote.dms.send":
		return p.forwardJSON(http.MethodPost, "/api/v1/dms", params)
	default:
		return p.dispatchForum(method, params)
	}
}

func (p *remoteProxy) dispatchForum(method string, params json.RawMessage) (any, error) {
	switch method {
	case "linkdesk.remote.forum.boards":
		return p.callJSON(http.MethodGet, "/api/v1/forum/boards", nil)
	case "linkdesk.remote.forum.board.create":
		return p.forwardJSON(http.MethodPost, "/api/v1/forum/boards", params)
	case "linkdesk.remote.forum.board.delete":
		return p.handleDeleteByField(params, "boardId", "/api/v1/admin/forum/boards/")
	case "linkdesk.remote.forum.posts":
		return p.handleForumPosts(params)
	case "linkdesk.remote.forum.post.read":
		return p.handleForumPostRead(params)
	case "linkdesk.remote.forum.post.create":
		return p.forwardJSON(http.MethodPost, "/api/v1/forum/posts", params)
	case "linkdesk.remote.forum.post.delete":
		return p.handleDeleteByField(params, "postId", "/api/v1/admin/forum/posts/")
	case "linkdesk.remote.forum.comment.create":
		return p.handleForumCommentCreate(params)
	case "linkdesk.remote.forum.reply.create":
		return p.handleForumReplyCreate(params)
	case "linkdesk.remote.forum.comment.delete":
		return p.handleDeleteByField(params, "commentId", "/api/v1/admin/forum/comments/")
	default:
		return nil, fmt.Errorf("unknown method: %s", method)
	}
}

func (p *remoteProxy) handleLogin(params json.RawMessage) (any, error) {
	var in struct {
		ServerURL string `json:"serverUrl"`
		ServerKey string `json:"serverKey"`
		Username  string `json:"username"`
		Password  string `json:"password"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, fmt.Errorf("invalid login payload: %w", err)
	}
	saved := p.loadSaved()
	rawURL := strings.TrimSpace(in.ServerURL)
	if rawURL == "" {
		rawURL = saved.ServerURL
	}
	cleanURL, err := normalizeServerURL(rawURL)
	if err != nil {
		return nil, err
	}
	key := strings.TrimSpace(in.ServerKey)
	if key == "" {
		key = saved.ServerKey
	}
	if key == "" {
		return nil, errors.New("请提供服务端接入 Key")
	}
	if strings.TrimSpace(in.Username) == "" || strings.TrimSpace(in.Password) == "" {
		return nil, errors.New("管理员账号与密码不能为空")
	}

	rawResp, err := p.doHTTP(cleanURL, key, "", http.MethodPost, "/api/v1/auth/admin-login", map[string]string{
		"username": strings.TrimSpace(in.Username),
		"password": in.Password,
	})
	if err != nil {
		return nil, err
	}
	var auth struct {
		Account      remoteAccount `json:"account"`
		SessionToken string        `json:"sessionToken"`
	}
	if err := json.Unmarshal(rawResp, &auth); err != nil {
		return nil, fmt.Errorf("解析登录响应失败：%w", err)
	}
	if auth.Account.Role != "admin" || auth.SessionToken == "" {
		return nil, errors.New("仅允许管理员账号登录桌面视窗")
	}
	p.session = remoteSessionState{
		ServerURL: cleanURL,
		ServerKey: key,
		Token:     auth.SessionToken,
		Account:   &auth.Account,
	}
	if err := p.saveConfig(savedRemoteConfig{
		ServerURL:    cleanURL,
		ServerKey:    key,
		LastUsername: auth.Account.Username,
	}); err != nil {
		return nil, err
	}
	return p.sessionInfo(), nil
}

func (p *remoteProxy) handleLogout() (any, error) {
	if p.session.Token != "" && p.session.ServerURL != "" {
		_, _ = p.doHTTP(p.session.ServerURL, p.session.ServerKey, p.session.Token, http.MethodPost, "/api/v1/auth/logout", nil)
	}
	p.session.Token = ""
	p.session.Account = nil
	return p.sessionInfo(), nil
}

func (p *remoteProxy) handleKeyRotate(params json.RawMessage) (any, error) {
	var in struct {
		DryRun bool `json:"dryRun"`
	}
	if len(params) > 0 {
		if err := json.Unmarshal(params, &in); err != nil {
			return nil, err
		}
	}
	raw, err := p.callRaw(http.MethodPost, "/api/v1/admin/access-key/rotate", in)
	if err != nil {
		return nil, err
	}
	var parsed map[string]any
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return nil, err
	}
	if newKey, ok := parsed["newKey"].(string); ok && newKey != "" && !in.DryRun {
		p.session.ServerKey = newKey
		saved := p.loadSaved()
		saved.ServerURL = p.session.ServerURL
		saved.ServerKey = newKey
		_ = p.saveConfig(saved)
	}
	return parsed, nil
}

func (p *remoteProxy) handleAccountStatus(params json.RawMessage) (any, error) {
	var in struct {
		Username string `json:"username"`
		Status   string `json:"status"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, err
	}
	return p.callJSON(http.MethodPatch, "/api/v1/admin/accounts/"+url.PathEscape(in.Username)+"/status", map[string]string{
		"status": in.Status,
	})
}

func (p *remoteProxy) handleGroupMessages(params json.RawMessage) (any, error) {
	var in struct {
		GroupID string `json:"groupId"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, err
	}
	return p.callJSON(http.MethodGet, "/api/v1/admin/groups/"+url.PathEscape(in.GroupID)+"/messages", nil)
}

func (p *remoteProxy) handleGroupSend(params json.RawMessage) (any, error) {
	var in struct {
		GroupID string `json:"groupId"`
		Content string `json:"content"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, err
	}
	return p.callJSON(http.MethodPost, "/api/v1/groups/"+url.PathEscape(in.GroupID)+"/messages", map[string]string{
		"content": in.Content,
	})
}

func (p *remoteProxy) handleDMRead(params json.RawMessage) (any, error) {
	var in struct {
		A string `json:"a"`
		B string `json:"b"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, err
	}
	q := url.Values{}
	q.Set("a", in.A)
	q.Set("b", in.B)
	return p.callJSON(http.MethodGet, "/api/v1/admin/dms/messages?"+q.Encode(), nil)
}

func (p *remoteProxy) handleForumPosts(params json.RawMessage) (any, error) {
	var in struct {
		BoardID string `json:"boardId"`
	}
	if len(params) > 0 {
		_ = json.Unmarshal(params, &in)
	}
	path := "/api/v1/forum/posts"
	if strings.TrimSpace(in.BoardID) != "" {
		path += "?board=" + url.QueryEscape(strings.TrimSpace(in.BoardID))
	}
	return p.callJSON(http.MethodGet, path, nil)
}

func (p *remoteProxy) handleForumPostRead(params json.RawMessage) (any, error) {
	var in struct {
		PostID string `json:"postId"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, err
	}
	return p.callJSON(http.MethodGet, "/api/v1/forum/posts/"+url.PathEscape(in.PostID), nil)
}

func (p *remoteProxy) handleForumCommentCreate(params json.RawMessage) (any, error) {
	var in struct {
		PostID  string `json:"postId"`
		Content string `json:"content"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, err
	}
	return p.callJSON(http.MethodPost, "/api/v1/forum/posts/"+url.PathEscape(in.PostID)+"/comments", map[string]string{
		"content": in.Content,
	})
}

func (p *remoteProxy) handleForumReplyCreate(params json.RawMessage) (any, error) {
	var in struct {
		CommentID string `json:"commentId"`
		Content   string `json:"content"`
	}
	if err := json.Unmarshal(params, &in); err != nil {
		return nil, err
	}
	return p.callJSON(http.MethodPost, "/api/v1/forum/comments/"+url.PathEscape(in.CommentID)+"/replies", map[string]string{
		"content": in.Content,
	})
}

func (p *remoteProxy) handleDeleteByField(params json.RawMessage, field, prefix string) (any, error) {
	var m map[string]string
	if err := json.Unmarshal(params, &m); err != nil {
		return nil, err
	}
	id := strings.TrimSpace(m[field])
	if id == "" {
		return nil, fmt.Errorf("缺少参数 %s", field)
	}
	return p.callJSON(http.MethodDelete, prefix+url.PathEscape(id), nil)
}

func (p *remoteProxy) forwardJSON(method, path string, params json.RawMessage) (any, error) {
	var body any
	if len(params) > 0 {
		if err := json.Unmarshal(params, &body); err != nil {
			return nil, err
		}
	}
	return p.callJSON(method, path, body)
}

func (p *remoteProxy) callJSON(method, path string, body any) (any, error) {
	raw, err := p.callRaw(method, path, body)
	if err != nil {
		return nil, err
	}
	var decoded any
	if err := json.Unmarshal(raw, &decoded); err != nil {
		return nil, fmt.Errorf("解析服务端响应失败：%w", err)
	}
	return decoded, nil
}

func (p *remoteProxy) callRaw(method, path string, body any) ([]byte, error) {
	if p.session.Token == "" || p.session.ServerURL == "" {
		return nil, errors.New("尚未登录管理员账号")
	}
	return p.doHTTP(p.session.ServerURL, p.session.ServerKey, p.session.Token, method, path, body)
}

func (p *remoteProxy) doHTTP(baseURL, key, token, method, path string, body any) ([]byte, error) {
	var reader io.Reader
	if body != nil {
		encoded, err := json.Marshal(body)
		if err != nil {
			return nil, err
		}
		reader = bytes.NewReader(encoded)
	}
	ctx, cancel := context.WithTimeout(context.Background(), remoteRequestTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, method, baseURL+path, reader)
	if err != nil {
		return nil, err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if key != "" {
		req.Header.Set("Authorization", "Bearer "+key)
	}
	if token != "" {
		req.Header.Set(linkSessionHeader, token)
	}
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("无法连接 eucli-link 服务端（%s）：%w", baseURL, err)
	}
	defer func() { _ = resp.Body.Close() }()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, remoteMaxResponseBytes+1))
	if err != nil {
		return nil, err
	}
	if len(raw) > remoteMaxResponseBytes {
		return nil, errors.New("服务端响应超出大小上限")
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		var env struct {
			Code    string `json:"code"`
			Message string `json:"message"`
		}
		_ = json.Unmarshal(raw, &env)
		if strings.TrimSpace(env.Message) != "" {
			return nil, errors.New(env.Message)
		}
		return nil, fmt.Errorf("服务端返回 HTTP %d", resp.StatusCode)
	}
	return raw, nil
}

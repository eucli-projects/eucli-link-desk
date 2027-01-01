package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRemoteProxyAdminLoginOverviewAndKeyRotation(t *testing.T) {
	activeKey := "initial-access-key-0001"
	const adminTok = "adm_session_001"

	mockServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+activeKey {
			w.WriteHeader(http.StatusUnauthorized)
			_ = json.NewEncoder(w).Encode(map[string]string{"code": "UNAUTHORIZED", "message": "接入密钥错误"})
			return
		}
		switch {
		case r.Method == http.MethodPost && r.URL.Path == "/api/v1/auth/admin-login":
			var req map[string]string
			_ = json.NewDecoder(r.Body).Decode(&req)
			if req["username"] != "boss" || req["password"] != "secret123" {
				w.WriteHeader(http.StatusUnauthorized)
				_ = json.NewEncoder(w).Encode(map[string]string{"code": "UNAUTHORIZED", "message": "管理员账号或密码错误"})
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]any{
				"account":      map[string]any{"id": "acc_1", "username": "boss", "displayName": "Boss", "role": "admin", "status": "active"},
				"sessionToken": adminTok,
			})
		case r.Method == http.MethodGet && r.URL.Path == "/api/v1/admin/overview":
			if r.Header.Get(linkSessionHeader) != adminTok {
				w.WriteHeader(http.StatusUnauthorized)
				return
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"service": "eucli-link", "accountCount": 4})
		case r.Method == http.MethodPost && r.URL.Path == "/api/v1/admin/access-key/rotate":
			activeKey = "rotated-access-key-9999"
			_ = json.NewEncoder(w).Encode(map[string]any{"dryRun": false, "keyMasked": "****9999", "newKey": activeKey})
		case r.Method == http.MethodPost && r.URL.Path == "/api/v1/auth/logout":
			_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer mockServer.Close()

	dir := t.TempDir()
	proxy := newRemoteProxy(dir)

	// Calling overview before admin login must fail fast.
	if _, err := proxy.dispatch("linkdesk.remote.overview", nil); err == nil {
		t.Fatal("expected overview before login to fail")
	}

	// Wrong credentials rejected.
	badParams, _ := json.Marshal(map[string]string{
		"serverUrl": mockServer.URL,
		"serverKey": activeKey,
		"username":  "alice",
		"password":  "wrong",
	})
	if _, err := proxy.dispatch("linkdesk.remote.login", badParams); err == nil {
		t.Fatal("expected non-admin/wrong login to fail")
	}

	// Valid admin login succeeds and masks serverKey in returned session info.
	okParams, _ := json.Marshal(map[string]string{
		"serverUrl": mockServer.URL,
		"serverKey": activeKey,
		"username":  "boss",
		"password":  "secret123",
	})
	res, err := proxy.dispatch("linkdesk.remote.login", okParams)
	if err != nil {
		t.Fatalf("admin login failed: %v", err)
	}
	encoded, _ := json.Marshal(res)
	if strings.Contains(string(encoded), activeKey) {
		t.Fatalf("session info must not expose plaintext serverKey: %s", string(encoded))
	}

	// Overview succeeds with active session.
	ov, err := proxy.dispatch("linkdesk.remote.overview", nil)
	if err != nil {
		t.Fatalf("overview failed: %v", err)
	}
	ovMap := ov.(map[string]any)
	if ovMap["service"] != "eucli-link" {
		t.Fatalf("unexpected overview: %+v", ovMap)
	}

	// Rotating access key updates sidecar live key so subsequent requests remain connected.
	if _, err := proxy.dispatch("linkdesk.remote.key.rotate", json.RawMessage(`{"dryRun":false}`)); err != nil {
		t.Fatalf("key rotate failed: %v", err)
	}
	if _, err := proxy.dispatch("linkdesk.remote.overview", nil); err != nil {
		t.Fatalf("overview after key rotation failed: %v", err)
	}

	// Logout clears active session.
	if _, err := proxy.dispatch("linkdesk.remote.logout", nil); err != nil {
		t.Fatalf("logout failed: %v", err)
	}
	if _, err := proxy.dispatch("linkdesk.remote.overview", nil); err == nil {
		t.Fatal("expected overview after logout to fail")
	}
}

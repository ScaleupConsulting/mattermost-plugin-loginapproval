package main

import (
	"encoding/json"
	"net/http"

	"github.com/mattermost/mattermost/server/public/model"
)

// adminDeps is what the System Console user list needs from the server, so tests can run it without one.
type adminDeps interface {
	isSystemAdmin(userID string) bool
	activeUsers(page, perPage int) ([]*model.User, error)
	server() serverSettings
	logError(msg string, keyValuePairs ...any)
}

// usersPerPage is the GetUsers page size used to walk every active user.
const usersPerPage = 200

// listedUser is one row of the System Console user list.
type listedUser struct {
	Username  string `json:"username"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	Email     string `json:"email"`
	// MfaActive is the gate's rule: TOTP turned on and server MFA enabled.
	MfaActive bool `json:"mfa_active"`
}

// usersResponse is the body of GET /api/v1/users.
type usersResponse struct {
	IsMFAEnabled bool         `json:"is_mfa_enabled"`
	Users        []listedUser `json:"users"`
}

// newRouter serves the plugin's HTTP API, all of it restricted to system admins.
func newRouter(d adminDeps) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/users", func(w http.ResponseWriter, _ *http.Request) { listUsers(d, w) })
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// The server sets Mattermost-User-Id from the session and drops any value the client sent.
		userID := r.Header.Get("Mattermost-User-Id")
		switch {
		case userID == "":
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "not signed in"})
		case !d.isSystemAdmin(userID):
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "only system admins can list users"})
		default:
			mux.ServeHTTP(w, r)
		}
	})
}

// listUsers returns every active non-bot user with the MFA status the gate acts on.
func listUsers(d adminDeps, w http.ResponseWriter) {
	server := d.server()
	listed := []listedUser{}
	for page := 0; ; page++ {
		users, err := d.activeUsers(page, usersPerPage)
		if err != nil {
			d.logError("Failed to list users", "error", err.Error())
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to list users"})
			return
		}
		for _, u := range users {
			if u.IsBot {
				continue
			}
			listed = append(listed, listedUser{
				Username:  u.Username,
				FirstName: u.FirstName,
				LastName:  u.LastName,
				Email:     u.Email,
				MfaActive: isTOTPChecked(u, server),
			})
		}
		if len(users) < usersPerPage {
			break
		}
	}
	writeJSON(w, http.StatusOK, usersResponse{IsMFAEnabled: server.IsMFAEnabled, Users: listed})
}

// writeJSON sends body as a JSON response with the given status.
func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

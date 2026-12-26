package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/mattermost/mattermost/server/public/model"
)

// fakeDirectory is an in-memory user store with one system admin.
type fakeDirectory struct {
	adminID     string
	users       []*model.User
	settings    serverSettings
	pagesServed int
	logs        []string
}

func (f *fakeDirectory) isSystemAdmin(userID string) bool { return userID == f.adminID }

func (f *fakeDirectory) activeUsers(page, perPage int) ([]*model.User, error) {
	f.pagesServed++
	start := min(page*perPage, len(f.users))
	return f.users[start:min(start+perPage, len(f.users))], nil
}

func (f *fakeDirectory) server() serverSettings { return f.settings }

func (f *fakeDirectory) logError(msg string, kv ...any) {
	f.logs = append(f.logs, fmt.Sprint(append([]any{msg}, kv...)...))
}

// getUsers calls GET /api/v1/users as userID ("" for no session).
func getUsers(t *testing.T, d *fakeDirectory, userID string) *httptest.ResponseRecorder {
	t.Helper()
	r := httptest.NewRequest(http.MethodGet, "/api/v1/users", nil)
	if userID != "" {
		r.Header.Set("Mattermost-User-Id", userID)
	}
	w := httptest.NewRecorder()
	newRouter(d).ServeHTTP(w, r)
	return w
}

func TestUsersRefusesWithoutSessionOrAdmin(t *testing.T) {
	d := &fakeDirectory{adminID: "admin", users: []*model.User{{Username: "alice"}}}
	for _, tc := range []struct {
		userID string
		want   int
	}{{"", http.StatusUnauthorized}, {"member", http.StatusForbidden}} {
		if w := getUsers(t, d, tc.userID); w.Code != tc.want {
			t.Errorf("user %q: got %d, want %d", tc.userID, w.Code, tc.want)
		}
	}
	if d.pagesServed != 0 {
		t.Errorf("refused requests read %d pages of users", d.pagesServed)
	}
}

func TestUsersListsEveryActiveHumanWithGateMFAStatus(t *testing.T) {
	d := &fakeDirectory{adminID: "admin", settings: serverSettings{IsMFAEnabled: true}}
	d.users = append(d.users,
		&model.User{Username: "alice", FirstName: "Alice", LastName: "Smith", Email: "alice@example.com", MfaActive: true},
		&model.User{Username: "botty", IsBot: true},
	)
	// Enough users to need a second page.
	for i := range usersPerPage {
		d.users = append(d.users, &model.User{Username: fmt.Sprintf("user%03d", i)})
	}

	w := getUsers(t, d, "admin")
	if w.Code != http.StatusOK {
		t.Fatalf("got %d: %s", w.Code, w.Body)
	}
	var got usersResponse
	if err := json.Unmarshal(w.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if !got.IsMFAEnabled || len(got.Users) != usersPerPage+1 || d.pagesServed != 2 {
		t.Fatalf("got is_mfa_enabled %v, %d users from %d pages", got.IsMFAEnabled, len(got.Users), d.pagesServed)
	}
	want := listedUser{Username: "alice", FirstName: "Alice", LastName: "Smith", Email: "alice@example.com", MfaActive: true}
	if got.Users[0] != want {
		t.Errorf("got %+v, want %+v", got.Users[0], want)
	}
	for _, u := range got.Users[1:] {
		if u.Username == "botty" || u.MfaActive {
			t.Errorf("unexpected row %+v", u)
		}
	}
}

func TestUsersShowNoMFAWhenServerMFAIsOff(t *testing.T) {
	d := &fakeDirectory{adminID: "admin", users: []*model.User{{Username: "alice", MfaActive: true}}}
	var got usersResponse
	if err := json.Unmarshal(getUsers(t, d, "admin").Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.IsMFAEnabled || len(got.Users) != 1 || got.Users[0].MfaActive {
		t.Errorf("got %+v, want alice without MFA, as the gate treats her", got)
	}
}

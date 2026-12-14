package main

import (
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestMain(m *testing.M) {
	slog.SetDefault(slog.New(slog.DiscardHandler))
	os.Exit(m.Run())
}

// newStaticDir creates a built-frontend look-alike: index.html and one asset.
func newStaticDir(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<html>app</html>"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(dir, "assets"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "assets", "app.js"), []byte("console.log(1)"), 0o644); err != nil {
		t.Fatal(err)
	}
	return dir
}

func serve(t *testing.T, h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

func TestStaticAndAPIRoutes(t *testing.T) {
	h, err := newHandler(newStaticDir(t))
	if err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		name, method, path, body string
		status                   int
		contains                 string
	}{
		{"index", "GET", "/", "", 200, "app"},
		{"asset", "GET", "/assets/app.js", "", 200, "console.log"},
		{"unknown path falls back to index", "GET", "/some/page", "", 200, "app"},
		{"directory falls back to index", "GET", "/assets/", "", 200, "app"},
		{"paths resolve inside the directory", "GET", "/etc/passwd", "", 200, "app"},
		{"HEAD is allowed", "HEAD", "/", "", 200, ""},
		{"POST to a static path", "POST", "/", "", 405, "Method Not Allowed"},
		{"API still works", "POST", "/api/v1/add", `{"a": 2, "b": 3}`, 200, `"result":5`},
		{"unknown API path is JSON, not index", "GET", "/api/v1/modulo", "", 404, `"NOT_FOUND"`},
		{"healthz", "GET", "/healthz", "", 200, `"ok"`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := serve(t, h, tc.method, tc.path, tc.body)
			if rec.Code != tc.status {
				t.Fatalf("status = %d, want %d", rec.Code, tc.status)
			}
			if !strings.Contains(rec.Body.String(), tc.contains) {
				t.Errorf("body = %q, want it to contain %q", rec.Body, tc.contains)
			}
		})
	}
}

func TestWithoutStaticDirOnlyAPIIsServed(t *testing.T) {
	h, err := newHandler("")
	if err != nil {
		t.Fatal(err)
	}
	if rec := serve(t, h, "GET", "/", ""); rec.Code != http.StatusNotFound {
		t.Errorf("GET / status = %d, want 404", rec.Code)
	}
	if rec := serve(t, h, "GET", "/healthz", ""); rec.Code != http.StatusOK {
		t.Errorf("GET /healthz status = %d, want 200", rec.Code)
	}
}

func TestStaticDirWithoutIndexIsRejected(t *testing.T) {
	if _, err := newHandler(t.TempDir()); err == nil {
		t.Fatal("want an error for a STATIC_DIR without index.html")
	}
}

func TestEachRequestIsLogged(t *testing.T) {
	var buf bytes.Buffer
	slog.SetDefault(slog.New(slog.NewJSONHandler(&buf, nil)))
	t.Cleanup(func() { slog.SetDefault(slog.New(slog.DiscardHandler)) })

	h, err := newHandler("")
	if err != nil {
		t.Fatal(err)
	}
	serve(t, h, "POST", "/api/v1/divide", `{"a": 1, "b": 0}`)

	var line struct {
		Msg      string `json:"msg"`
		Method   string `json:"method"`
		Path     string `json:"path"`
		Status   int    `json:"status"`
		Duration *int64 `json:"duration"`
	}
	if err := json.Unmarshal(buf.Bytes(), &line); err != nil {
		t.Fatalf("log line %q: %v", buf.String(), err)
	}
	if line.Msg != "request" || line.Method != "POST" || line.Path != "/api/v1/divide" || line.Status != 422 || line.Duration == nil {
		t.Errorf("log line = %+v", line)
	}
}

func TestRunShutsDownWhenContextIsCancelled(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() { done <- run(ctx, "127.0.0.1:0", "") }()

	cancel()
	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("run = %v, want nil after a graceful shutdown", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("run did not return after the context was cancelled")
	}
}

func TestRunReportsListenErrors(t *testing.T) {
	if err := run(context.Background(), "invalid-address", ""); err == nil {
		t.Fatal("want an error for an invalid address")
	}
}

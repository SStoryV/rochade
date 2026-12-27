package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"testing/fstest"
)

func setup(t *testing.T) (http.Handler, string) {
	p := filepath.Join(t.TempDir(), "sub", "f.json")
	var n atomic.Int64
	return handler(fstest.MapFS{"index.html": {Data: []byte("<p>hi")}}, &store{path: p}, &n), p
}

func do(h http.Handler, method, host, body string, key bool) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "http://"+host+"/api/state", strings.NewReader(body))
	if key {
		r.Header.Set("X-Rochade", "1")
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestStateRoundtripAndBackup(t *testing.T) {
	h, p := setup(t)
	if w := do(h, "GET", "127.0.0.1", "", true); w.Body.String() != "null" {
		t.Fatalf("leer erwartet, bekam %q", w.Body)
	}
	for _, b := range []string{`{"a":1}`, `{"a":2}`} {
		if w := do(h, "PUT", "127.0.0.1", b, true); w.Code != 204 {
			t.Fatalf("PUT: %d", w.Code)
		}
	}
	if w := do(h, "GET", "localhost:47615", "", true); w.Body.String() != `{"a":2}` {
		t.Fatalf("falscher Stand %q", w.Body)
	}
	if b, _ := os.ReadFile(p + ".bak"); string(b) != `{"a":1}` {
		t.Fatalf("falsche Sicherung %q", b)
	}
	if err := os.WriteFile(p, nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if w := do(h, "GET", "127.0.0.1", "", true); w.Body.String() != `{"a":1}` {
		t.Fatalf("Sicherung nicht gelesen: %q", w.Body)
	}
}

func TestRejects(t *testing.T) {
	h, _ := setup(t)
	if w := do(h, "GET", "evil.example", "", true); w.Code != 403 {
		t.Fatal("fremder Host erlaubt")
	}
	if w := do(h, "PUT", "127.0.0.1", `{}`, false); w.Code != 403 {
		t.Fatal("fehlender Zusatzkopf erlaubt")
	}
	if w := do(h, "PUT", "127.0.0.1", `{"a":`, true); w.Code != 400 {
		t.Fatal("abgeschnittene Daten erlaubt")
	}
}

func TestBeschaedigterStand(t *testing.T) {
	dir := t.TempDir()
	p := filepath.Join(dir, "fortschritt.json")
	s := &store{path: p}
	for _, x := range []string{`{"a":1}`, `{"a":2}`} {
		if err := s.write([]byte(x)); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(p, []byte(`{"a":`), 0o644); err != nil {
		t.Fatal(err)
	}
	if b, _ := s.read(); string(b) != `{"a":1}` {
		t.Fatalf("aus .bak: %s", b)
	}
	if err := s.write([]byte(`{"a":3}`)); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(p + ".bak"); string(b) != `{"a":1}` {
		t.Fatalf("beschädigter Stand hat den Vorgänger ersetzt: %s", b)
	}
	if b, _ := os.ReadFile(p + ".defekt"); string(b) != `{"a":` {
		t.Fatalf("beschädigte Datei nicht aufgehoben: %s", b)
	}
	_ = os.WriteFile(p, nil, 0o644)
	_ = os.Remove(p + ".bak")
	if b, _ := s.read(); string(b) != `{"a":1}` {
		t.Fatalf("aus Tagesstand: %s", b)
	}
}

func TestTagesstaende(t *testing.T) {
	dir := t.TempDir()
	s := &store{path: filepath.Join(dir, "fortschritt.json")}
	if err := os.MkdirAll(filepath.Join(dir, "Sicherungen"), 0o755); err != nil {
		t.Fatal(err)
	}
	for i := 1; i < 10; i++ {
		_ = os.WriteFile(filepath.Join(dir, "Sicherungen", fmt.Sprintf("fortschritt-2020-01-0%d.json", i)), []byte("{}"), 0o644)
	}
	_ = s.write([]byte(`{"a":1}`))
	_ = s.write([]byte(`{"a":2}`))
	if l := s.days(); len(l) != keepDays || !strings.HasSuffix(l[0], "2020-01-04.json") {
		t.Fatalf("Tagesstände: %v", l)
	}
}

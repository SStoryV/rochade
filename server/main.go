// Startprogramm für Rochade: liefert die Oberfläche lokal aus, speichert den Fortschritt als Datei und öffnet ein App-Fenster.
package main

import (
	"embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed all:dist
var embedded embed.FS

const (
	port     = "47615"
	maxState = 128 << 20
	keepDays = 7
)

type store struct {
	mu   sync.Mutex
	path string
}

func (s *store) read() ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	b, err := os.ReadFile(s.path)
	if err == nil && json.Valid(b) {
		return b, nil
	}
	// Beschädigt oder leer: erst der vorige Stand, dann die Tagesstände vom neuesten zum ältesten.
	days := s.days()
	slices.Reverse(days)
	for _, p := range append([]string{s.path + ".bak"}, days...) {
		if b, e := os.ReadFile(p); e == nil && json.Valid(b) {
			log.Printf("Stand aus %s geladen", filepath.Base(p))
			return b, nil
		}
	}
	if err == nil || errors.Is(err, fs.ErrNotExist) {
		return []byte("null"), nil
	}
	return nil, err
}

// days nennt die Tagesstände, der älteste zuerst.
func (s *store) days() []string {
	l, _ := filepath.Glob(filepath.Join(filepath.Dir(s.path), "Sicherungen", "fortschritt-*.json"))
	slices.Sort(l)
	return l
}

// keepDay hebt den ersten Stand jedes Tages auf. Ein Fehler dabei verhindert das Speichern nicht.
func (s *store) keepDay(old []byte) {
	dir := filepath.Join(filepath.Dir(s.path), "Sicherungen")
	p := filepath.Join(dir, "fortschritt-"+time.Now().Format("2006-01-02")+".json")
	if _, err := os.Stat(p); err == nil || os.MkdirAll(dir, 0o755) != nil {
		return
	}
	if os.WriteFile(p+".tmp", old, 0o644) != nil || os.Rename(p+".tmp", p) != nil {
		return
	}
	for l := s.days(); len(l) > keepDays; l = l[1:] {
		_ = os.Remove(l[0])
	}
}

// write ersetzt die Datei erst, wenn die neue vollständig auf der Platte liegt. Der vorige Stand bleibt als .bak erhalten.
func (s *store) write(b []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := os.MkdirAll(filepath.Dir(s.path), 0o755); err != nil {
		return err
	}
	tmp := s.path + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if err == nil {
		err = f.Sync()
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		return err
	}
	// Ein beschädigter Stand darf den guten Vorgänger nie ersetzen.
	if old, e := os.ReadFile(s.path); e == nil && json.Valid(old) {
		if err := os.WriteFile(s.path+".bak", old, 0o644); err != nil {
			return err
		}
		s.keepDay(old)
	} else if e == nil && len(old) > 0 {
		_ = os.WriteFile(s.path+".defekt", old, 0o644)
	}
	return os.Rename(tmp, s.path)
}

func handler(web fs.FS, st *store, clients *atomic.Int64) http.Handler {
	mux := http.NewServeMux()
	files := http.FileServerFS(web)
	mux.HandleFunc("GET /api/ping", func(w http.ResponseWriter, _ *http.Request) { fmt.Fprint(w, "rochade") })
	mux.HandleFunc("GET /api/alive", func(w http.ResponseWriter, r *http.Request) {
		clients.Add(1)
		defer clients.Add(-1)
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-store")
		fl, _ := w.(http.Flusher)
		t := time.NewTicker(15 * time.Second)
		defer t.Stop()
		for {
			if _, err := io.WriteString(w, ": da\n\n"); err != nil {
				return
			}
			if fl != nil {
				fl.Flush()
			}
			select {
			case <-r.Context().Done():
				return
			case <-t.C:
			}
		}
	})
	// Der Zusatzkopf verhindert, dass fremde Webseiten den Spielstand lesen oder überschreiben.
	guard := func(h http.HandlerFunc) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			if r.Header.Get("X-Rochade") != "1" {
				http.Error(w, "nicht erlaubt", http.StatusForbidden)
				return
			}
			h(w, r)
		}
	}
	mux.HandleFunc("GET /api/state", guard(func(w http.ResponseWriter, _ *http.Request) {
		b, err := st.read()
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(b)
	}))
	mux.HandleFunc("PUT /api/state", guard(func(w http.ResponseWriter, r *http.Request) {
		b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxState))
		if err != nil || len(b) < 2 || b[0] != '{' || !json.Valid(b) {
			http.Error(w, "ungültiger Spielstand", http.StatusBadRequest)
			return
		}
		if err := st.write(b); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/assets/") {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		} else {
			w.Header().Set("Cache-Control", "no-cache")
		}
		files.ServeHTTP(w, r)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host, _, err := net.SplitHostPort(r.Host)
		if err != nil {
			host = r.Host
		}
		if host != "127.0.0.1" && host != "localhost" {
			http.Error(w, "nur lokal", http.StatusForbidden)
			return
		}
		h := w.Header()
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		h.Set("Cross-Origin-Embedder-Policy", "require-corp")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("X-Content-Type-Options", "nosniff")
		mux.ServeHTTP(w, r)
	})
}

func openWindow(url, dataDir string) error {
	if runtime.GOOS != "windows" {
		return exec.Command("xdg-open", url).Start()
	}
	for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LocalAppData")} {
		for _, exe := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
			p := filepath.Join(base, exe)
			if _, err := os.Stat(p); base == "" || err != nil {
				continue
			}
			if exec.Command(p, "--app="+url, "--user-data-dir="+filepath.Join(dataDir, "Fenster"), "--window-size=1440,940", "--no-first-run", "--no-default-browser-check").Start() == nil {
				return nil
			}
		}
	}
	return exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
}

func die(msg string, err error) {
	log.Printf("%s %v", msg, err)
	alert(msg)
	os.Exit(1)
}

func main() {
	addr := flag.String("addr", "127.0.0.1:"+port, "Adresse des lokalen Servers")
	data := flag.String("data", "", "Ordner für den Fortschritt")
	quiet := flag.Bool("no-window", false, "kein Fenster öffnen und nicht automatisch beenden")
	flag.Parse()
	if *data == "" {
		base, err := os.UserConfigDir()
		if err != nil {
			base = "."
		}
		*data = filepath.Join(base, "Rochade")
	}
	if err := os.MkdirAll(*data, 0o755); err == nil {
		if f, err := os.OpenFile(filepath.Join(*data, "rochade.log"), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o644); err == nil {
			log.SetOutput(io.MultiWriter(f, os.Stderr))
		}
	}
	// Windows liest MIME-Typen aus der Registry, und dort sind sie manchmal falsch eingetragen.
	for ext, t := range map[string]string{".js": "text/javascript; charset=utf-8", ".wasm": "application/wasm", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json", ".html": "text/html; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp", ".wav": "audio/wav"} {
		_ = mime.AddExtensionType(ext, t)
	}
	url := "http://" + *addr + "/"
	ln, err := net.Listen("tcp", *addr)
	if err != nil {
		c := http.Client{Timeout: 2 * time.Second}
		if r, e := c.Get(url + "api/ping"); e == nil {
			b, _ := io.ReadAll(io.LimitReader(r.Body, 64))
			_ = r.Body.Close()
			if string(b) == "rochade" {
				if !*quiet {
					_ = openWindow(url, *data)
				}
				return
			}
		}
		die("Rochade kann nicht starten, weil der Port 47615 von einem anderen Programm belegt ist.", err)
	}
	web, err := fs.Sub(embedded, "dist")
	if err != nil {
		die("Rochade wurde unerwartet beendet.", err)
	}
	var clients atomic.Int64
	srv := &http.Server{Handler: handler(web, &store{path: filepath.Join(*data, "fortschritt.json")}, &clients), ReadHeaderTimeout: 10 * time.Second}
	if !*quiet {
		if err := openWindow(url, *data); err != nil {
			die("Es wurde kein Browser gefunden. Installiere Microsoft Edge oder Google Chrome.", err)
		}
		go func() {
			idle := 0
			for range time.Tick(5 * time.Second) {
				if clients.Load() > 0 {
					idle = 0
				} else if idle++; idle >= 12 {
					_ = srv.Close()
					return
				}
			}
		}()
	}
	log.Printf("Rochade läuft auf %s", url)
	if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
		die("Rochade wurde unerwartet beendet.", err)
	}
}

package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/clerk/clerk-sdk-go/v2"
	clerkhttp "github.com/clerk/clerk-sdk-go/v2/http"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
)

type servidor struct {
	db        *pgxpool.Pool
	geminiKey string
}

type solicitud struct {
	ID          int       `json:"id"`
	Titulo      string    `json:"titulo"`
	Descripcion string    `json:"descripcion"`
	Estado      string    `json:"estado"`
	Categoria   string    `json:"categoria"`
	Prioridad   string    `json:"prioridad"`
	CreadoEn    time.Time `json:"creadoEn"`
}

type peticionClasificar struct {
	Titulo      string `json:"titulo"`
	Descripcion string `json:"descripcion"`
}

type respuestaClasificar struct {
	Categoria string `json:"categoria"`
	Prioridad string `json:"prioridad"`
}

func main() {
	_ = godotenv.Load("../.env.local")

	clave := os.Getenv("CLERK_SECRET_KEY")
	if clave == "" {
		log.Fatal("falta CLERK_SECRET_KEY en .env.local")
	}
	clerk.SetKey(clave)

	urlBD := os.Getenv("DATABASE_URL")
	if urlBD == "" {
		log.Fatal("falta DATABASE_URL en .env.local")
	}
	pool, err := pgxpool.New(context.Background(), urlBD)
	if err != nil {
		log.Fatalf("no se pudo preparar la base de datos: %v", err)
	}
	defer pool.Close()

	geminiKey := strings.TrimSpace(os.Getenv("GEMINI_API_KEY"))
	log.Printf("GEMINI_API_KEY cargada: %v", geminiKey != "")

	s := &servidor{
		db:        pool,
		geminiKey: geminiKey,
	}
	auth := clerkhttp.WithHeaderAuthorization()

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", health)
	mux.Handle("GET /me", auth(http.HandlerFunc(me)))
	mux.Handle("GET /solicitudes", auth(http.HandlerFunc(s.listarSolicitudes)))
	mux.Handle("POST /clasificar", auth(http.HandlerFunc(s.clasificar)))

	puerto := os.Getenv("PORT")
	if puerto == "" {
		puerto = "8080"
	}
	log.Printf("API escuchando en http://localhost:%s", puerto)
	log.Fatal(http.ListenAndServe(":"+puerto, cors(mux)))
}

func health(w http.ResponseWriter, r *http.Request) {
	escribirJSON(w, http.StatusOK, map[string]string{"estado": "ok"})
}

func me(w http.ResponseWriter, r *http.Request) {
	claims, ok := clerk.SessionClaimsFromContext(r.Context())
	if !ok {
		escribirJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	escribirJSON(w, http.StatusOK, map[string]string{
		"userId":  claims.Subject,
		"orgId":   claims.ActiveOrganizationID,
		"orgRole": claims.ActiveOrganizationRole,
	})
}

func (s *servidor) listarSolicitudes(w http.ResponseWriter, r *http.Request) {
	claims, ok := clerk.SessionClaimsFromContext(r.Context())
	if !ok {
		escribirJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	if claims.ActiveOrganizationID == "" {
		escribirJSON(w, http.StatusBadRequest, map[string]string{"error": "elige una organización"})
		return
	}

	filas, err := s.db.Query(r.Context(),
		`SELECT id, titulo, descripcion, estado, categoria, prioridad, creado_en
		   FROM solicitudes
		  WHERE org_id = $1
		  ORDER BY creado_en DESC`,
		claims.ActiveOrganizationID,
	)
	if err != nil {
		log.Printf("error al consultar: %v", err)
		escribirJSON(w, http.StatusInternalServerError, map[string]string{"error": "error interno"})
		return
	}
	defer filas.Close()

	items := []solicitud{}
	for filas.Next() {
		var x solicitud
		if err := filas.Scan(&x.ID, &x.Titulo, &x.Descripcion, &x.Estado, &x.Categoria, &x.Prioridad, &x.CreadoEn); err != nil {
			log.Printf("error al leer fila: %v", err)
			escribirJSON(w, http.StatusInternalServerError, map[string]string{"error": "error interno"})
			return
		}
		items = append(items, x)
	}
	escribirJSON(w, http.StatusOK, items)
}

func (s *servidor) clasificar(w http.ResponseWriter, r *http.Request) {
	var req peticionClasificar
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		log.Printf("POST /clasificar JSON inválido: %v", err)
		escribirJSON(w, http.StatusBadRequest, map[string]string{"error": "JSON inválido"})
		return
	}

	resultado := respuestaClasificar{Categoria: "otro", Prioridad: "media"}
	if s.geminiKey == "" {
		log.Println("POST /clasificar: GEMINI_API_KEY vacía; usando fallback otro/media")
		escribirJSON(w, http.StatusOK, resultado)
		return
	}

	prompt := fmt.Sprintf(
		`Clasifica esta solicitud de soporte. Responde ÚNICAMENTE con un JSON válido (sin markdown, sin comillas invertidas) con dos claves:
- "categoria": uno de ["acceso", "facturacion", "soporte_tecnico", "tramite", "otro"]
- "prioridad": uno de ["baja", "media", "alta"]

Título: %s
Descripción: %s`,
		req.Titulo, req.Descripcion,
	)

	payload := map[string]any{
		"contents": []map[string]any{
			{"parts": []map[string]string{{"text": prompt}}},
		},
		"generationConfig": map[string]any{
			"responseMimeType": "application/json",
		},
	}
	cuerpo, _ := json.Marshal(payload)

	url := "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + s.geminiKey
	clienteHTTP := &http.Client{Timeout: 20 * time.Second}
	resp, err := clienteHTTP.Post(url, "application/json", bytes.NewReader(cuerpo))
	if err != nil {
		log.Printf("POST /clasificar error HTTP a Gemini: %v", err)
		escribirJSON(w, http.StatusOK, resultado)
		return
	}
	defer resp.Body.Close()

	rawBody, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("POST /clasificar error leyendo body: %v", err)
		escribirJSON(w, http.StatusOK, resultado)
		return
	}

	if resp.StatusCode != http.StatusOK {
		log.Printf("POST /clasificar Gemini HTTP %d: %s", resp.StatusCode, string(rawBody))
		escribirJSON(w, http.StatusOK, resultado)
		return
	}

	var geminiResp struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.Unmarshal(rawBody, &geminiResp); err != nil {
		log.Printf("POST /clasificar error parseando Gemini JSON: %v", err)
		escribirJSON(w, http.StatusOK, resultado)
		return
	}

	if len(geminiResp.Candidates) > 0 && len(geminiResp.Candidates[0].Content.Parts) > 0 {
		texto := strings.TrimSpace(geminiResp.Candidates[0].Content.Parts[0].Text)
		texto = strings.TrimPrefix(texto, "```json")
		texto = strings.TrimPrefix(texto, "```")
		texto = strings.TrimSuffix(texto, "```")
		texto = strings.TrimSpace(texto)

		var parsed respuestaClasificar
		if err := json.Unmarshal([]byte(texto), &parsed); err != nil {
			log.Printf("POST /clasificar error parseando clasificación (%s): %v", texto, err)
		} else {
			if parsed.Categoria != "" {
				resultado.Categoria = parsed.Categoria
			}
			if parsed.Prioridad != "" {
				resultado.Prioridad = parsed.Prioridad
			}
		}
	}

	log.Printf("POST /clasificar resultado -> categoria=%s prioridad=%s", resultado.Categoria, resultado.Prioridad)
	escribirJSON(w, http.StatusOK, resultado)
}

func escribirJSON(w http.ResponseWriter, estado int, datos any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(estado)
	_ = json.NewEncoder(w).Encode(datos)
}

func cors(next http.Handler) http.Handler {
	permitidos := map[string]bool{"http://localhost:3000": true}
	for _, o := range strings.Split(os.Getenv("ALLOWED_ORIGINS"), ",") {
		if o = strings.TrimSpace(o); o != "" {
			permitidos[o] = true
		}
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origen := r.Header.Get("Origin")
		if permitidos[origen] {
			w.Header().Set("Access-Control-Allow-Origin", origen)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
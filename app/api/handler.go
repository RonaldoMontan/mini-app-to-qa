package main

import (
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"sync"

	"golang.org/x/crypto/bcrypt"
)

const sessionCookie = "qa_hub_session"

type api struct {
	database *sql.DB
	sessions map[string]int64
	mu       sync.RWMutex
}

func newHandler(database *sql.DB) http.Handler {
	service := &api{database: database, sessions: make(map[string]int64)}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", service.health)
	mux.HandleFunc("POST /api/login", service.login)
	mux.Handle("GET /api/products", service.requireLogin(http.HandlerFunc(service.listProducts)))
	mux.Handle("POST /api/orders", service.requireLogin(http.HandlerFunc(service.createOrder)))
	return mux
}

func (service *api) health(writer http.ResponseWriter, request *http.Request) {
	if err := service.database.PingContext(request.Context()); err != nil {
		writeError(writer, http.StatusServiceUnavailable, "database unavailable")
		return
	}
	writeJSON(writer, http.StatusOK, map[string]string{"status": "ok"})
}

func (service *api) login(writer http.ResponseWriter, request *http.Request) {
	var credentials struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := decodeJSON(request, &credentials); err != nil {
		writeError(writer, http.StatusBadRequest, "invalid request")
		return
	}

	var userID int64
	var passwordHash string
	err := service.database.QueryRowContext(
		request.Context(),
		"SELECT id, password_hash FROM users WHERE username = $1",
		credentials.Username,
	).Scan(&userID, &passwordHash)
	if err != nil || bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(credentials.Password)) != nil {
		writeError(writer, http.StatusUnauthorized, "invalid username or password")
		return
	}

	tokenBytes := make([]byte, 32)
	if _, err := rand.Read(tokenBytes); err != nil {
		writeError(writer, http.StatusInternalServerError, "could not create session")
		return
	}
	token := hex.EncodeToString(tokenBytes)
	service.mu.Lock()
	service.sessions[token] = userID
	service.mu.Unlock()

	http.SetCookie(writer, &http.Cookie{
		Name:     sessionCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   3600,
	})
	writeJSON(writer, http.StatusOK, map[string]string{"username": credentials.Username})
}

func (service *api) requireLogin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		cookie, err := request.Cookie(sessionCookie)
		if err != nil {
			writeError(writer, http.StatusUnauthorized, "login required")
			return
		}
		service.mu.RLock()
		_, ok := service.sessions[cookie.Value]
		service.mu.RUnlock()
		if !ok {
			writeError(writer, http.StatusUnauthorized, "login required")
			return
		}
		next.ServeHTTP(writer, request)
	})
}

func (service *api) listProducts(writer http.ResponseWriter, request *http.Request) {
	rows, err := service.database.QueryContext(request.Context(), "SELECT id, name, description, price_cents FROM products ORDER BY id")
	if err != nil {
		writeError(writer, http.StatusInternalServerError, "could not list products")
		return
	}
	defer rows.Close()

	type product struct {
		ID          int64  `json:"id"`
		Name        string `json:"name"`
		Description string `json:"description"`
		PriceCents  int    `json:"price_cents"`
	}
	products := make([]product, 0)
	for rows.Next() {
		var item product
		if err := rows.Scan(&item.ID, &item.Name, &item.Description, &item.PriceCents); err != nil {
			writeError(writer, http.StatusInternalServerError, "could not list products")
			return
		}
		products = append(products, item)
	}
	if err := rows.Err(); err != nil {
		writeError(writer, http.StatusInternalServerError, "could not list products")
		return
	}
	writeJSON(writer, http.StatusOK, products)
}

func (service *api) createOrder(writer http.ResponseWriter, request *http.Request) {
	var input struct {
		ProductID int64 `json:"product_id"`
		Quantity  int   `json:"quantity"`
	}
	if err := decodeJSON(request, &input); err != nil || input.ProductID < 1 || input.Quantity < 1 || input.Quantity > 10 {
		writeError(writer, http.StatusBadRequest, "invalid order")
		return
	}

	cookie, _ := request.Cookie(sessionCookie)
	service.mu.RLock()
	userID := service.sessions[cookie.Value]
	service.mu.RUnlock()

	var item struct {
		ID         int64  `json:"id"`
		ProductID  int64  `json:"product_id"`
		Product    string `json:"product_name"`
		Quantity   int    `json:"quantity"`
		TotalCents int    `json:"total_cents"`
	}
	item.ProductID = input.ProductID
	item.Quantity = input.Quantity
	err := service.database.QueryRowContext(request.Context(),
		"SELECT name, price_cents FROM products WHERE id = $1", input.ProductID,
	).Scan(&item.Product, &item.TotalCents)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(writer, http.StatusNotFound, "product not found")
		return
	}
	if err != nil {
		writeError(writer, http.StatusInternalServerError, "could not create order")
		return
	}
	item.TotalCents *= input.Quantity
	err = service.database.QueryRowContext(request.Context(),
		"INSERT INTO orders (user_id, product_id, quantity, total_cents) VALUES ($1, $2, $3, $4) RETURNING id",
		userID, input.ProductID, input.Quantity, item.TotalCents,
	).Scan(&item.ID)
	if err != nil {
		writeError(writer, http.StatusInternalServerError, "could not create order")
		return
	}
	writeJSON(writer, http.StatusCreated, item)
}

func decodeJSON(request *http.Request, destination any) error {
	decoder := json.NewDecoder(http.MaxBytesReader(nil, request.Body, 1<<20))
	decoder.DisallowUnknownFields()
	return decoder.Decode(destination)
}

func writeJSON(writer http.ResponseWriter, status int, value any) {
	writer.Header().Set("Content-Type", "application/json")
	writer.WriteHeader(status)
	_ = json.NewEncoder(writer).Encode(value)
}

func writeError(writer http.ResponseWriter, status int, message string) {
	writeJSON(writer, status, map[string]string{"error": message})
}


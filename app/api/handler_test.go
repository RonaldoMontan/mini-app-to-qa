package main

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	_ "github.com/jackc/pgx/v5/stdlib"
)

var testDatabase *sql.DB

func TestMain(m *testing.M) {
	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		panic("DATABASE_URL is required; run the tests with PostgreSQL available")
	}

	var err error
	testDatabase, err = sql.Open("pgx", databaseURL)
	if err != nil {
		panic(err)
	}
	if err := testDatabase.Ping(); err != nil {
		panic(err)
	}

	exitCode := m.Run()
	_ = testDatabase.Close()
	os.Exit(exitCode)
}

func setupTest(t *testing.T) *httptest.Server {
	t.Helper()
	if _, err := testDatabase.Exec("TRUNCATE orders RESTART IDENTITY"); err != nil {
		t.Fatal(err)
	}
	return httptest.NewServer(newHandler(testDatabase))
}

func TestHealth(t *testing.T) {
	server := setupTest(t)
	defer server.Close()

	response, err := http.Get(server.URL + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, response.StatusCode)
	}
}

func TestLoginRejectsInvalidPassword(t *testing.T) {
	server := setupTest(t)
	defer server.Close()

	response := postJSON(t, server.URL+"/api/login", map[string]string{
		"username": "cliente",
		"password": "incorreta",
	})
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected status %d, got %d", http.StatusUnauthorized, response.StatusCode)
	}
}

func TestLoginListsProductsAndCreatesOrder(t *testing.T) {
	server := setupTest(t)
	defer server.Close()

	login := postJSON(t, server.URL+"/api/login", map[string]string{
		"username": "cliente",
		"password": "password",
	})
	defer login.Body.Close()
	if login.StatusCode != http.StatusOK {
		t.Fatalf("expected login status %d, got %d", http.StatusOK, login.StatusCode)
	}
	cookies := login.Cookies()
	if len(cookies) == 0 {
		t.Fatal("expected login session cookie")
	}

	request, err := http.NewRequest(http.MethodGet, server.URL+"/api/products", nil)
	if err != nil {
		t.Fatal(err)
	}
	request.AddCookie(cookies[0])
	productsResponse, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer productsResponse.Body.Close()
	var products []struct {
		ID int64 `json:"id"`
	}
	if err := json.NewDecoder(productsResponse.Body).Decode(&products); err != nil {
		t.Fatal(err)
	}
	if productsResponse.StatusCode != http.StatusOK || len(products) == 0 {
		t.Fatalf("expected products, got status %d and %d products", productsResponse.StatusCode, len(products))
	}

	orderRequest, err := http.NewRequest(http.MethodPost, server.URL+"/api/orders", bytes.NewBufferString(`{"product_id":1,"quantity":2}`))
	if err != nil {
		t.Fatal(err)
	}
	orderRequest.Header.Set("Content-Type", "application/json")
	orderRequest.AddCookie(cookies[0])
	orderResponse, err := http.DefaultClient.Do(orderRequest)
	if err != nil {
		t.Fatal(err)
	}
	defer orderResponse.Body.Close()
	var confirmation struct {
		ID         int64 `json:"id"`
		TotalCents int   `json:"total_cents"`
	}
	if err := json.NewDecoder(orderResponse.Body).Decode(&confirmation); err != nil {
		t.Fatal(err)
	}
	if orderResponse.StatusCode != http.StatusCreated || confirmation.ID < 1 || confirmation.TotalCents != 1598 {
		t.Fatalf("unexpected order confirmation: status=%d confirmation=%+v", orderResponse.StatusCode, confirmation)
	}

	var savedOrders int
	if err := testDatabase.QueryRow("SELECT COUNT(*) FROM orders WHERE id = $1", confirmation.ID).Scan(&savedOrders); err != nil {
		t.Fatal(err)
	}
	if savedOrders != 1 {
		t.Fatalf("expected order to be persisted, found %d records", savedOrders)
	}
}

func TestProductsRequireLogin(t *testing.T) {
	server := setupTest(t)
	defer server.Close()

	response, err := http.Get(server.URL + "/api/products")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected status %d, got %d", http.StatusUnauthorized, response.StatusCode)
	}
}

func postJSON(t *testing.T, url string, value any) *http.Response {
	t.Helper()
	body, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	request, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	request.Header.Set("Content-Type", "application/json")
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	return response
}

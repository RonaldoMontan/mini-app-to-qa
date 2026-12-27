FROM golang:1.22-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -o /api .

FROM alpine:3.21
RUN adduser -D -H appuser
COPY --from=build /api /api
USER appuser
EXPOSE 8080
CMD ["/api"]
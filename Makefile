.PHONY: help up down logs build frontend backend demo dev-ui dev-front clean

help:
	@echo "Targets:"
	@echo "  up          - docker compose up --build (전체 스택)"
	@echo "  down        - docker compose down -v"
	@echo "  logs        - 전체 로그 tail"
	@echo "  build       - 관리 UI 이미지와 데모 앱 이미지 빌드"
	@echo "  frontend    - 프론트엔드 빌드 후 backend embed 디렉터리로 복사"
	@echo "  backend     - Go 백엔드 빌드"
	@echo "  dev-front   - Vite 개발 서버 (프록시 -> :8080)"
	@echo "  dev-ui      - Go 백엔드 로컬 실행 (CONNECT_URL 필요)"

up:
	docker compose up --build

down:
	docker compose down -v

logs:
	docker compose logs -f

build:
	docker compose build debezium-ui demo-app

# 로컬에서 embed 바이너리를 만들려면 프론트를 먼저 빌드해 dist를 복사한다.
frontend:
	cd frontend && npm install && npm run build
	rm -rf backend/internal/web/dist
	cp -r frontend/dist backend/internal/web/dist

backend: frontend
	cd backend && CGO_ENABLED=0 go build -o ../bin/debezium-ui .

dev-front:
	cd frontend && npm run dev

dev-ui:
	cd backend && CONNECT_URL=$${CONNECT_URL:-http://localhost:8083} go run .

clean:
	rm -rf bin frontend/dist backend/internal/web/dist/assets demo-app/build

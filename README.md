# Debezium UI + CDC Demo

![CI](https://github.com/heebin2/debezium-ui/actions/workflows/ci.yml/badge.svg)

Debezium 커넥터를 조회·제어하는 **kafka-ui 스타일 관리 UI**와, 실제 CDC 전파를 보여주는
**엔드투엔드 데모 스택**입니다.

- **관리 UI** — React + Material UI SPA를 **Go 바이너리에 `embed`로 내장**해 하나의
  실행 파일이 프론트와 REST API를 함께 호스팅합니다. **단일 Dockerfile**로 빌드됩니다.
  Go 백엔드는 **Kafka Connect REST API**를 호출해 커넥터를 목록/상태 조회, 생성, 수정,
  일시정지, 재개, 재시작, 삭제합니다.
- **CDC 데모** — MySQL `source_message` 테이블에 데이터를 넣으면 Debezium이 변경을 캡처해
  Kafka로 보내고, Spring Boot 컨슈머가 변환해 `target_message` 테이블에 전파합니다.
  Thymeleaf + Material 디자인 UI(외부 CDN 의존 없는 자체 완결형)에서 두 테이블 전파를
  실시간(SSE, 프록시 환경 대비 폴링 폴백 포함)으로 확인합니다.

## 아키텍처

```
                     ┌───────────────────────────────┐
   브라우저  ───────▶ │ Debezium UI  (Go + React SPA) │ :8080
                     └──────────────┬────────────────┘
                                    │ REST
                                    ▼
  MySQL ──binlog──▶ Kafka Connect (Debezium)  ──▶ Kafka ──┐
   ▲  :3306            :8083                     :9092     │
   │                                                      ▼
   │                                       ┌───────────────────────────┐
   └──────────── target_message ◀──────────│ Spring Boot 데모 (Thymeleaf│ :8081
                  (전파 결과)   write        │  + Material UI + SSE)     │
                                            └───────────────────────────┘
```

## 빠른 시작 (Docker)

```bash
docker compose up --build
```

기동되는 서비스:

| 서비스           | 주소                     | 설명                                  |
| ---------------- | ------------------------ | ------------------------------------- |
| Debezium UI      | http://localhost:8080    | 커넥터 관리 UI                        |
| 데모 앱          | http://localhost:8081    | CDC 전파 데모 UI                      |
| Kafka Connect    | http://localhost:8083    | Debezium REST API                     |
| MySQL            | localhost:3306           | demo DB (user: `demo` / pw: `demo`)   |

`connector-register` 서비스가 기동 시 `source-message-connector`를 자동 등록합니다.
(관리 UI의 **Create connector**에서 직접 만들거나 삭제해도 됩니다.)

## 데모 시연

1. http://localhost:8081 접속.
2. 상단 입력창에 메시지를 입력하고 **전송** → `source_message`에 행이 추가됩니다.
3. 잠시 후 오른쪽 `target_message` 패널에 **대문자로 변환된** 행이 나타나고, 이벤트 로그에
   전파 과정이 표시됩니다. (한 테이블 변경 → 다른 테이블로 전파)
4. http://localhost:8080 의 관리 UI에서 커넥터를 **Pause** 하면 전파가 멈추고,
   **Resume** 하면 그동안 쌓인 변경이 다시 전파됩니다.

## 커넥터 수동 등록 (선택)

```bash
curl -X POST -H "Content-Type: application/json" \
  --data @deploy/connectors/source-message-connector.json \
  http://localhost:8083/connectors
```

## 로컬 개발

### 관리 UI

```bash
# 백엔드 (Kafka Connect가 :8083에 떠 있어야 함)
cd backend && CONNECT_URL=http://localhost:8083 go run .

# 프론트엔드 개발 서버 (/api 는 :8080 으로 프록시)
cd frontend && npm install && npm run dev   # http://localhost:5173
```

임베드 바이너리 빌드:

```bash
make backend        # 프론트 빌드 → dist 복사 → Go 빌드 (bin/debezium-ui)
```

### 데모 앱

로컬 실행에는 **JDK 25**가 필요합니다(Gradle 9.1 / Spring Boot 3.5). MySQL·Kafka가 떠 있어야 합니다.

```bash
cd demo-app && ./gradlew bootRun
```

## 관리 UI REST API

| Method | Path                                             | 설명                    |
| ------ | ------------------------------------------------ | ----------------------- |
| GET    | `/api/health`                                    | UI/Connect 상태         |
| GET    | `/api/cluster`                                   | Connect 클러스터 정보   |
| GET    | `/api/connectors`                                | 커넥터 목록 + 상태      |
| POST   | `/api/connectors`                                | 커넥터 생성             |
| GET    | `/api/connectors/{name}`                         | 설정 + 상태 + 토픽      |
| PUT    | `/api/connectors/{name}/config`                  | 설정 수정               |
| PUT    | `/api/connectors/{name}/pause` \| `/resume`      | 일시정지 / 재개         |
| POST   | `/api/connectors/{name}/restart`                 | 재시작                  |
| POST   | `/api/connectors/{name}/tasks/{id}/restart`      | 태스크 재시작           |
| DELETE | `/api/connectors/{name}`                         | 삭제                    |
| GET    | `/api/connector-plugins`                         | 설치된 플러그인 목록    |

## 프로젝트 구조

```
backend/    Go 관리 백엔드 (Kafka Connect 클라이언트 + REST + SPA embed)
frontend/   React + MUI SPA (Vite)
demo-app/   Spring Boot CDC 데모 (Thymeleaf + Material UI)
deploy/     MySQL init.sql, 커넥터 정의
Dockerfile  관리 UI 단일 이미지 (node → go → distroless)
docker-compose.yml
```

## 참고 사항

- **관리 UI**는 React + MUI를 Vite로 빌드해 Go 바이너리에 내장하므로 런타임 외부 의존이
  없습니다(폰트 Roboto만 CDN, 차단 시 시스템 폰트로 대체).
- **데모 UI**는 외부 CDN 의존을 제거해 네이티브 컨트롤 + 인라인 SVG 아이콘 + Material 스타일
  CSS로 구성됩니다. 실시간 갱신은 SSE를 사용하되, `text/event-stream`을 버퍼링하는 프록시
  환경을 대비해 2초 폴링 폴백이 있습니다.
- 커넥터는 `JsonConverter`(schemas.enable=false)로 설정되어 컨슈머가 순수 JSON 이벤트를
  받습니다.

## 테스트 / CI

GitHub Actions(`.github/workflows/ci.yml`)가 푸시·PR마다 세 컴포넌트를 검증합니다.

| Job | 내용 |
| --- | --- |
| backend  | `go vet` + `go test ./...` (Kafka Connect 클라이언트/핸들러 단위 테스트) |
| frontend | `npm ci` + `npm run build` (타입체크 포함) |
| demo-app | `./gradlew build` (CDC 이벤트 파싱/변환 단위 테스트 포함, JDK 25) |

로컬 실행:

```bash
cd backend && go test ./...
cd frontend && npm ci && npm run build
cd demo-app && ./gradlew test
```

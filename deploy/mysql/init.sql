-- MySQL 컨테이너 최초 기동 시 실행된다(entrypoint가 demo DB와 demo 유저를 먼저 생성).
-- 여기서는 데모 테이블과 Debezium 전용 계정을 만든다.

USE demo;

-- 소스 테이블: UI가 여기에 행을 삽입 → Debezium이 변경을 캡처.
CREATE TABLE IF NOT EXISTS source_message (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    content    VARCHAR(500) NOT NULL,
    created_at DATETIME(3)  NOT NULL,
    PRIMARY KEY (id)
) ENGINE = InnoDB;

-- 타깃 테이블: CDC 컨슈머가 변환 결과를 여기에 반영.
CREATE TABLE IF NOT EXISTS target_message (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    source_id     BIGINT       NOT NULL,
    content_upper VARCHAR(500) NOT NULL,
    processed_at  DATETIME(3)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_target_source (source_id)
) ENGINE = InnoDB;

-- Debezium MySQL 커넥터용 계정 (CDC에 필요한 최소 권한).
CREATE USER IF NOT EXISTS 'debezium'@'%' IDENTIFIED BY 'dbz';
GRANT SELECT, RELOAD, SHOW DATABASES, REPLICATION SLAVE, REPLICATION CLIENT, LOCK TABLES
    ON *.* TO 'debezium'@'%';
FLUSH PRIVILEGES;

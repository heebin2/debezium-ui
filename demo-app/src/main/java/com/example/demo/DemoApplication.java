package com.example.demo;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * CDC 데모 애플리케이션.
 *
 * <p>흐름: UI에서 source_message 삽입 → Debezium이 MySQL binlog 변경 캡처 →
 * Kafka 토픽 발행 → {@code DebeziumEventConsumer}가 이벤트를 변환해 target_message에 반영 →
 * SSE로 UI에 실시간 전파.
 */
@SpringBootApplication
public class DemoApplication {
    public static void main(String[] args) {
        SpringApplication.run(DemoApplication.class, args);
    }
}

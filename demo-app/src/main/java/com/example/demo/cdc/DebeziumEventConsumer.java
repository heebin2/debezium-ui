package com.example.demo.cdc;

import com.example.demo.domain.TargetMessage;
import com.example.demo.domain.TargetMessageRepository;
import com.example.demo.web.SseHub;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * source_message 테이블의 Debezium CDC 이벤트를 소비한다.
 *
 * <p>커넥터가 JsonConverter(schemas.enable=false)로 설정되어 있어 메시지 값은
 * {@code {"before":..,"after":..,"op":"c|u|r|d",...}} 형태의 순수 JSON이다.
 * after 페이로드의 content를 대문자로 변환하여 target_message에 멱등하게 반영한다.
 */
@Component
public class DebeziumEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(DebeziumEventConsumer.class);

    private final TargetMessageRepository targetRepo;
    private final SseHub sseHub;
    private final ObjectMapper mapper = new ObjectMapper();

    public DebeziumEventConsumer(TargetMessageRepository targetRepo, SseHub sseHub) {
        this.targetRepo = targetRepo;
        this.sseHub = sseHub;
    }

    @KafkaListener(topics = "${demo.cdc.topic}", groupId = "cdc-demo")
    @Transactional
    public void onMessage(String message) {
        if (message == null || message.isBlank()) {
            return; // tombstone
        }
        try {
            JsonNode root = mapper.readTree(message);
            // Debezium envelope: payload는 최상위 혹은 {"payload":{...}} 안에 있을 수 있다.
            JsonNode payload = root.has("payload") ? root.get("payload") : root;
            String op = payload.path("op").asText("");
            JsonNode after = payload.get("after");
            JsonNode before = payload.get("before");

            switch (op) {
                case "c", "r", "u" -> {
                    if (after == null || after.isNull()) {
                        return;
                    }
                    long sourceId = after.path("id").asLong();
                    String content = after.path("content").asText("");
                    applyUpsert(sourceId, content.toUpperCase());
                }
                case "d" -> {
                    if (before != null && !before.isNull()) {
                        long sourceId = before.path("id").asLong();
                        targetRepo.deleteBySourceId(sourceId);
                        sseHub.broadcast("target-deleted", Map.of("sourceId", sourceId));
                    }
                }
                default -> log.debug("ignoring op={}", op);
            }
        } catch (Exception e) {
            log.error("failed to process CDC event: {}", e.getMessage(), e);
        }
    }

    private void applyUpsert(long sourceId, String contentUpper) {
        TargetMessage target = targetRepo.findBySourceId(sourceId)
                .map(existing -> {
                    existing.update(contentUpper);
                    return existing;
                })
                .orElseGet(() -> new TargetMessage(sourceId, contentUpper));
        TargetMessage saved = targetRepo.save(target);
        log.info("propagated source #{} -> target #{} ({})", sourceId, saved.getId(), contentUpper);
        sseHub.broadcast("target", Map.of(
                "id", saved.getId(),
                "sourceId", saved.getSourceId(),
                "contentUpper", saved.getContentUpper(),
                "processedAt", saved.getProcessedAt().toString()));
    }
}

package com.example.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.demo.domain.TargetMessage;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

/**
 * Debezium 이벤트(JsonConverter, schemas.enable=false) 파싱과 전파 변환 계약을 검증한다.
 * Spring 컨텍스트나 외부 인프라 없이 순수 단위 테스트로 동작한다.
 */
class CdcEventParsingTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void parsesInsertEnvelopeAndUppercasesContent() throws Exception {
        String message = "{\"op\":\"c\",\"before\":null,"
                + "\"after\":{\"id\":7,\"content\":\"hello cdc\"}}";

        JsonNode payload = mapper.readTree(message);
        JsonNode after = payload.get("after");

        long sourceId = after.path("id").asLong();
        String content = after.path("content").asText();

        TargetMessage target = new TargetMessage(sourceId, content.toUpperCase());

        assertThat(payload.path("op").asText()).isEqualTo("c");
        assertThat(target.getSourceId()).isEqualTo(7L);
        assertThat(target.getContentUpper()).isEqualTo("HELLO CDC");
    }

    @Test
    void handlesPayloadWrappedEnvelope() throws Exception {
        // 일부 설정에서는 페이로드가 {"payload": {...}} 로 감싸진다.
        String message = "{\"payload\":{\"op\":\"u\","
                + "\"after\":{\"id\":3,\"content\":\"World\"}}}";

        JsonNode root = mapper.readTree(message);
        JsonNode payload = root.has("payload") ? root.get("payload") : root;
        JsonNode after = payload.get("after");

        assertThat(payload.path("op").asText()).isEqualTo("u");
        assertThat(after.path("content").asText().toUpperCase()).isEqualTo("WORLD");
    }
}

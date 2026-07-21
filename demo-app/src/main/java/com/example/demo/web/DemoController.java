package com.example.demo.web;

import com.example.demo.domain.SourceMessage;
import com.example.demo.domain.SourceMessageRepository;
import com.example.demo.domain.TargetMessage;
import com.example.demo.domain.TargetMessageRepository;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseBody;

/** 데모 UI 페이지 + 소스/타깃 메시지 REST 엔드포인트. */
@Controller
public class DemoController {

    private final SourceMessageRepository sourceRepo;
    private final TargetMessageRepository targetRepo;
    private final SseHub sseHub;

    public DemoController(SourceMessageRepository sourceRepo,
                          TargetMessageRepository targetRepo,
                          SseHub sseHub) {
        this.sourceRepo = sourceRepo;
        this.targetRepo = targetRepo;
        this.sseHub = sseHub;
    }

    /** Thymeleaf 메인 페이지. */
    @GetMapping("/")
    public String index() {
        return "index";
    }

    @GetMapping("/api/messages/source")
    @ResponseBody
    public List<SourceMessage> listSource() {
        return sourceRepo.findTop50ByOrderByIdDesc();
    }

    @GetMapping("/api/messages/target")
    @ResponseBody
    public List<TargetMessage> listTarget() {
        return targetRepo.findTop50ByOrderByIdDesc();
    }

    /** 소스 테이블에 메시지를 삽입한다. 이후 Debezium이 변경을 캡처한다. */
    @PostMapping("/api/messages")
    @ResponseBody
    public ResponseEntity<SourceMessage> create(@RequestBody Map<String, String> body) {
        String content = body.getOrDefault("content", "").trim();
        if (content.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        SourceMessage saved = sourceRepo.save(new SourceMessage(content));
        // 소스 삽입 즉시 UI에 반영(타깃 전파는 CDC 왕복 후 도착).
        sseHub.broadcast("source", Map.of(
                "id", saved.getId(),
                "content", saved.getContent(),
                "createdAt", saved.getCreatedAt().toString()));
        return ResponseEntity.ok(saved);
    }

    /** 소스 행 삭제(CDC delete 이벤트로 타깃도 정리됨). */
    @DeleteMapping("/api/messages/{id}")
    @ResponseBody
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!sourceRepo.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        sourceRepo.deleteById(id);
        sseHub.broadcast("source-deleted", Map.of("id", id));
        return ResponseEntity.noContent().build();
    }
}

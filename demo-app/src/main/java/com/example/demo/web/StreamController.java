package com.example.demo.web;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** 실시간 변경 스트림(SSE) 엔드포인트. */
@RestController
public class StreamController {

    private final SseHub sseHub;

    public StreamController(SseHub sseHub) {
        this.sseHub = sseHub;
    }

    @GetMapping(value = "/api/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return sseHub.register();
    }
}

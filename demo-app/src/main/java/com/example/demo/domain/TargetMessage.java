package com.example.demo.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** 타깃 테이블. CDC 컨슈머가 소스 변경을 변환하여 여기에 기록한다. */
@Entity
@Table(name = "target_message")
public class TargetMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 원본 source_message.id (멱등 upsert 키). */
    @Column(name = "source_id", nullable = false, unique = true)
    private Long sourceId;

    @Column(name = "content_upper", nullable = false, length = 500)
    private String contentUpper;

    @Column(name = "processed_at", nullable = false)
    private Instant processedAt;

    protected TargetMessage() {
    }

    public TargetMessage(Long sourceId, String contentUpper) {
        this.sourceId = sourceId;
        this.contentUpper = contentUpper;
        this.processedAt = Instant.now();
    }

    public void update(String contentUpper) {
        this.contentUpper = contentUpper;
        this.processedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public Long getSourceId() {
        return sourceId;
    }

    public String getContentUpper() {
        return contentUpper;
    }

    public Instant getProcessedAt() {
        return processedAt;
    }
}

package com.example.demo.domain;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TargetMessageRepository extends JpaRepository<TargetMessage, Long> {
    List<TargetMessage> findTop50ByOrderByIdDesc();

    Optional<TargetMessage> findBySourceId(Long sourceId);

    void deleteBySourceId(Long sourceId);
}

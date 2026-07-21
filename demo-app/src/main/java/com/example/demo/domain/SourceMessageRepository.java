package com.example.demo.domain;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SourceMessageRepository extends JpaRepository<SourceMessage, Long> {
    List<SourceMessage> findTop50ByOrderByIdDesc();
}

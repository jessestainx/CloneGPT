-- CloneGPT MySQL Database Schema
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- Usuários
CREATE TABLE `users` (
  `id` varchar(36) NOT NULL DEFAULT (UUID()),
  `email` varchar(255) NOT NULL UNIQUE,
  `name` varchar(255) NOT NULL,
  `avatar` varchar(500) NULL,
  `plan` enum('explorer', 'founder', 'agency', 'enterprise') DEFAULT 'explorer',
  `analyses_used` int DEFAULT 0,
  `analyses_limit` int DEFAULT 3,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Análises
CREATE TABLE `analyses` (
  `id` varchar(36) NOT NULL DEFAULT (UUID()),
  `user_id` varchar(36) NOT NULL,
  `url` varchar(1000) NOT NULL,
  `title` varchar(255) NOT NULL,
  `score` decimal(3,1) NOT NULL,
  `category` varchar(100) NOT NULL,
  `status` enum('processing', 'completed', 'failed') DEFAULT 'processing',
  `data` json NOT NULL,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Códigos Gerados
CREATE TABLE `generated_codes` (
  `id` varchar(36) NOT NULL DEFAULT (UUID()),
  `analysis_id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `project_name` varchar(255) NOT NULL,
  `tech_stack` json NOT NULL,
  `files` json NOT NULL,
  `status` enum('generating', 'completed', 'failed') DEFAULT 'generating',
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`analysis_id`) REFERENCES `analyses`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Assinaturas
CREATE TABLE `subscriptions` (
  `id` varchar(36) NOT NULL DEFAULT (UUID()),
  `user_id` varchar(36) NOT NULL,
  `plan` enum('explorer', 'founder', 'agency', 'enterprise') NOT NULL,
  `status` enum('active', 'canceled', 'past_due') DEFAULT 'active',
  `amount` decimal(10,2) NOT NULL,
  `current_period_end` timestamp NOT NULL,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Métricas
CREATE TABLE `analytics_events` (
  `id` varchar(36) NOT NULL DEFAULT (UUID()),
  `user_id` varchar(36) NULL,
  `event_type` varchar(100) NOT NULL,
  `event_data` json NULL,
  `created_at` timestamp DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Dados iniciais
INSERT INTO `users` (`id`, `email`, `name`, `plan`) VALUES
('demo-user', 'demo@clonegpt.com', 'Demo User', 'founder');

INSERT INTO `analyses` (`id`, `user_id`, `url`, `title`, `score`, `category`, `status`, `data`) VALUES
('1', 'demo-user', 'https://calendly.com', 'Calendly', 8.6, 'scheduling', 'completed', 
'{"painPoints": ["Too expensive", "Complex setup"], "cloneStrategy": {"name": "SimpleScheduler"}}'),
('2', 'demo-user', 'https://notion.so', 'Notion', 7.4, 'productivity', 'completed',
'{"painPoints": ["Too complex", "Slow loading"], "cloneStrategy": {"name": "SimpleNotes"}}');

SET FOREIGN_KEY_CHECKS = 1;
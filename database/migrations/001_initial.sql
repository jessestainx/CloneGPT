-- Migration 001: Initial Schema
USE clonegpt;

CREATE TABLE IF NOT EXISTS `users` (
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

CREATE TABLE IF NOT EXISTS `analyses` (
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

INSERT IGNORE INTO `users` (`id`, `email`, `name`, `plan`) VALUES
('demo-user', 'demo@clonegpt.com', 'Demo User', 'founder');

INSERT IGNORE INTO `analyses` (`id`, `user_id`, `url`, `title`, `score`, `category`, `status`, `data`) VALUES
('1', 'demo-user', 'https://calendly.com', 'Calendly', 8.6, 'scheduling', 'completed', 
'{"painPoints": ["Too expensive", "Complex setup"], "cloneStrategy": {"name": "SimpleScheduler"}}'),
('2', 'demo-user', 'https://notion.so', 'Notion', 7.4, 'productivity', 'completed',
'{"painPoints": ["Too complex", "Slow loading"], "cloneStrategy": {"name": "SimpleNotes"}}');
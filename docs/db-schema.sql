-- Schema bazei de date: Spatiu colaborativ de proiect
-- MySQL 8+. Corespunde modelelor din back-end/models.
-- Numele bazei trebuie sa fie acelasi cu DB_NAME din back-end/.env.
-- Scriptul nu sterge nimic: tabelele care exista deja raman neschimbate.

CREATE DATABASE IF NOT EXISTS tw_db
  CHARACTER SET utf8mb3
  COLLATE utf8mb3_general_ci;

USE tw_db;

-- Utilizatori: contul se creeaza la primul login cu Google
CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  googleSub VARCHAR(191) NOT NULL,
  email VARCHAR(191) NOT NULL,
  name VARCHAR(100) NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_google_sub (googleSub),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- Proiecte
CREATE TABLE IF NOT EXISTS projects (
  id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  createdById INT NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_projects_created_by (createdById),
  FOREIGN KEY (createdById) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- Membrii unui proiect si rolul lor
CREATE TABLE IF NOT EXISTS project_members (
  id INT NOT NULL AUTO_INCREMENT,
  projectId INT NOT NULL,
  userId INT NOT NULL,
  role ENUM('MANAGER', 'MEMBER') NOT NULL DEFAULT 'MEMBER',
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_project_members (projectId, userId),
  KEY idx_project_members_user (userId),
  FOREIGN KEY (projectId) REFERENCES projects (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (userId) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- Panourile unui proiect
CREATE TABLE IF NOT EXISTS boards (
  id INT NOT NULL AUTO_INCREMENT,
  projectId INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_boards_project_name (projectId, name),
  FOREIGN KEY (projectId) REFERENCES projects (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- Coloanele unui panou: cate una pentru fiecare stare
CREATE TABLE IF NOT EXISTS board_columns (
  id INT NOT NULL AUTO_INCREMENT,
  boardId INT NOT NULL,
  status ENUM('TODO', 'IN_PROGRESS', 'BLOCKED', 'IN_REVIEW', 'DONE') NOT NULL,
  title VARCHAR(60) NOT NULL,
  position INT NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_board_columns_status (boardId, status),
  FOREIGN KEY (boardId) REFERENCES boards (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- Sarcini; version detecteaza editarile facute pe date vechi
CREATE TABLE IF NOT EXISTS tasks (
  id INT NOT NULL AUTO_INCREMENT,
  boardId INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  status ENUM('TODO', 'IN_PROGRESS', 'BLOCKED', 'IN_REVIEW', 'DONE') NOT NULL DEFAULT 'TODO',
  priority ENUM('LOW', 'MEDIUM', 'HIGH') NOT NULL DEFAULT 'MEDIUM',
  dueDate DATE NULL,
  assigneeId INT NULL,
  createdById INT NOT NULL,
  statusReason VARCHAR(500) NULL,
  version INT NOT NULL DEFAULT 1,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_tasks_board_status (boardId, status),
  KEY idx_tasks_board_due_date (boardId, dueDate),
  KEY idx_tasks_assignee (assigneeId),
  KEY idx_tasks_created_by (createdById),
  FOREIGN KEY (boardId) REFERENCES boards (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (assigneeId) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (createdById) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- Comentariile unei sarcini
CREATE TABLE IF NOT EXISTS comments (
  id INT NOT NULL AUTO_INCREMENT,
  taskId INT NOT NULL,
  authorId INT NOT NULL,
  body TEXT NOT NULL,
  createdAt DATETIME NOT NULL,
  updatedAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_comments_task_created (taskId, createdAt),
  KEY idx_comments_author (authorId),
  FOREIGN KEY (taskId) REFERENCES tasks (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (authorId) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- Istoricul schimbarilor; taskId nu are cheie externa, ca istoricul
-- sa ramana si dupa stergerea sarcinii
CREATE TABLE IF NOT EXISTS activity_events (
  id INT NOT NULL AUTO_INCREMENT,
  projectId INT NOT NULL,
  taskId INT NULL,
  actorId INT NOT NULL,
  type VARCHAR(50) NOT NULL,
  payload JSON NULL,
  createdAt DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_activity_project (projectId, id),
  KEY idx_activity_task (taskId, id),
  KEY idx_activity_actor (actorId),
  FOREIGN KEY (projectId) REFERENCES projects (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (actorId) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

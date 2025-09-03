# 🗄️ MySQL Database Setup - CloneGPT

## 📋 **CONFIGURAÇÃO RÁPIDA**

### 1. **Criar Banco de Dados**
```sql
-- No phpMyAdmin ou MySQL CLI
CREATE DATABASE clonegpt CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE clonegpt;
```

### 2. **Executar Schema**
```bash
# Via phpMyAdmin: Importar arquivo schema.sql
# Via CLI:
mysql -u root -p clonegpt < database/schema.sql
```

### 3. **Configurar .env.local**
```env
# Adicionar ao .env.local
DATABASE_URL="mysql://root:password@localhost:3306/clonegpt"
```

## 🏗️ **ESTRUTURA DO BANCO**

### **Tabelas Principais:**
- `users` - Usuários e planos
- `analyses` - Análises de apps
- `generated_codes` - Códigos MVP gerados
- `subscriptions` - Assinaturas ativas
- `analytics_events` - Eventos de tracking

### **Relacionamentos:**
```
users (1) → (N) analyses
users (1) → (1) subscriptions
analyses (1) → (N) generated_codes
users (1) → (N) analytics_events
```

## 📊 **DADOS DEMO INCLUSOS**

### **Usuário Demo:**
- Email: demo@clonegpt.com
- Plano: Founder
- ID: demo-user

### **Análises Demo:**
- Calendly (Score: 8.6)
- Notion (Score: 7.4)

## 🔧 **PRÓXIMOS PASSOS**

1. **Executar schema.sql**
2. **Configurar DATABASE_URL**
3. **Testar conexão**
4. **Migrar dados mock para MySQL**

## ⚡ **COMANDOS ÚTEIS**

```sql
-- Ver todas as tabelas
SHOW TABLES;

-- Ver estrutura de uma tabela
DESCRIBE users;

-- Contar registros
SELECT COUNT(*) FROM analyses;

-- Ver análises por usuário
SELECT u.name, COUNT(a.id) as total_analyses 
FROM users u 
LEFT JOIN analyses a ON u.id = a.user_id 
GROUP BY u.id;
```

**Banco pronto para produção! 🚀**
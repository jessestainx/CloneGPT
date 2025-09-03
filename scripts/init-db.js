const { Pool } = require('pg')

async function initDatabase() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
  })

  try {
    console.log('Initializing database...')
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS analyses (
        id VARCHAR PRIMARY KEY,
        data JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR PRIMARY KEY,
        email VARCHAR UNIQUE NOT NULL,
        name VARCHAR,
        image VARCHAR,
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE TABLE IF NOT EXISTS subscriptions (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR REFERENCES users(id),
        plan VARCHAR NOT NULL,
        status VARCHAR NOT NULL,
        stripe_subscription_id VARCHAR,
        created_at TIMESTAMP DEFAULT NOW()
      );
      
      CREATE INDEX IF NOT EXISTS idx_analyses_score ON analyses USING GIN ((data->'score'));
      CREATE INDEX IF NOT EXISTS idx_analyses_user ON analyses USING GIN ((data->'userId'));
      CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
    `)
    
    console.log('Database initialized successfully!')
  } catch (error) {
    console.error('Database initialization failed:', error)
  } finally {
    await pool.end()
  }
}

initDatabase()
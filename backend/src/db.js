

const { Pool } = require('pg');


function getDBConfig() {
  if (process.env.VCAP_SERVICES) {
    console.log('[db] Detected VCAP_SERVICES — using Cloud Foundry PostgreSQL binding');
    const vcap = JSON.parse(process.env.VCAP_SERVICES);
    const pgService =
      vcap['postgresql'] ||
      vcap['postgresql-db'] ||
      vcap['elephantsql'] ||
      vcap['aws-rds-postgresql'] ||
      Object.values(vcap).flat().find(s => s.credentials && s.credentials.uri && s.credentials.uri.startsWith('postgres'));

    if (!pgService) {
      throw new Error('No PostgreSQL service found in VCAP_SERVICES');
    }

    const creds = Array.isArray(pgService) ? pgService[0].credentials : pgService.credentials;

    if (creds.uri) {
      return { connectionString: creds.uri, ssl: { rejectUnauthorized: false } };
    }

    return {
      host: creds.hostname || creds.host,
      port: creds.port || 5432,
      database: creds.dbname || creds.name,
      user: creds.username || creds.user,
      password: creds.password,
      ssl: { rejectUnauthorized: false },
    };
  }


  console.log('[db] No VCAP_SERVICES — using local .env config');
  return {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'library_db',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  };
}

const pool = new Pool(getDBConfig());

async function initDB() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS books (
        id          SERIAL PRIMARY KEY,
        title       VARCHAR(255)  NOT NULL,
        author      VARCHAR(255)  NOT NULL,
        genre       VARCHAR(100),
        isbn        VARCHAR(20)   UNIQUE,
        year        INTEGER,
        description TEXT,
        available   BOOLEAN       DEFAULT TRUE,
        created_at  TIMESTAMP     DEFAULT NOW(),
        updated_at  TIMESTAMP     DEFAULT NOW()
      );
    `);
    console.log('[db] Schema ready — books table initialized');
  } finally {
    client.release();
  }
}

module.exports = { pool, initDB };

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

function loadEnv(envPath) {
  const env = {};
  if (!fs.existsSync(envPath)) return env;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return env;
}

async function main() {
  const env = loadEnv(path.join(__dirname, '..', '.env'));
  const config = {
    host: process.env.DB_HOST || env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || env.DB_PORT || '3306', 10),
    user: process.env.DB_USERNAME || env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD ?? env.DB_PASSWORD ?? '',
    database: process.env.DB_DATABASE || env.DB_DATABASE || 'labtrack_db',
  };

  const conn = await mysql.createConnection(config);
  try {
    console.log(`Connected to MySQL (${config.host}:${config.port}/${config.database})`);
    const tables = ['users', 'laboratories', 'equipment', 'appointments', 'appointment_equipment'];
    for (const table of tables) {
      const [rows] = await conn.query(`SELECT COUNT(*) AS count FROM \`${table}\``);
      console.log(`  - ${table.padEnd(24)} : ${rows[0].count} row(s)`);
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('MySQL verification failed:', err.message);
  process.exit(1);
});

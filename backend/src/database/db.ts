import { Pool, types } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// A date has no time or timezone: keep it as YYYY-MM-DD, which is also how the app compares them
types.setTypeParser(types.builtins.DATE, value => value);
// Amounts are at most DECIMAL(10, 2), which a number holds exactly enough to add up and format
types.setTypeParser(types.builtins.NUMERIC, parseFloat);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

export default pool;


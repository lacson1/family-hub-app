import { Pool } from 'pg';

const testPool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres_test@localhost:5434/familyhub_test',
});

/**
 * Reset the test database by truncating all tables
 */
export async function resetDatabase() {
    const client = await testPool.connect();
    try {
        await client.query('BEGIN');

        // Disable foreign key checks temporarily
        await client.query('SET session_replication_role = replica;');

        // Truncate all tables
        const tables = [
            'contact_links',
            'contact_family_associations',
            'contacts',
            'notifications',
            'meals',
            'budgets',
            'transactions',
            'family_relationships',
            'shopping_items',
            'events',
            'tasks',
            'family_members',
            'families',
            'users'
        ];

        for (const table of tables) {
            await client.query(`TRUNCATE TABLE ${table} CASCADE;`);
        }

        // Re-enable foreign key checks
        await client.query('SET session_replication_role = DEFAULT;');

        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error resetting database:', error);
        throw error;
    } finally {
        client.release();
    }
}

/**
 * Seed the test user's family with members
 */
export async function seedDatabase(familyId: string, userName: string) {
    await testPool.query(
        `INSERT INTO family_members (name, role, color, generation, family_id) VALUES
        ($2, 'Parent', 'bg-indigo-500', 0, $1),
        ('John Doe', 'Parent', 'bg-blue-500', 0, $1),
        ('Jane Doe', 'Parent', 'bg-pink-500', 0, $1),
        ('Little Johnny', 'Child', 'bg-green-500', 1, $1)`,
        [familyId, userName]
    );
}

/**
 * Execute a raw SQL query
 */
export async function executeQuery(query: string, params?: unknown[]) {
    const client = await testPool.connect();
    try {
        const result = await client.query(query, params);
        return result;
    } finally {
        client.release();
    }
}

/**
 * Close the database connection pool
 */
export async function closeDatabase() {
    await testPool.end();
}


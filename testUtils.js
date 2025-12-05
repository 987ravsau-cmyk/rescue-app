import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

// Create a separate test database pool
const testPool = new Pool({
  connectionString: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Function to create test users
async function createTestUser(email, role = 'restaurant', name = 'Test User') {
  const password = 'testpassword123';
  const hashedPassword = await bcrypt.hash(password, 12);
  
  const result = await testPool.query(
    'INSERT INTO users (email, role, name, password_hash) VALUES ($1, $2, $3, $4) RETURNING *',
    [email, role, name, hashedPassword]
  );
  
  return {
    user: result.rows[0],
    password: password
  };
}

// Function to create test food items
async function createTestFood(restaurantEmail, title = 'Test Food', description = 'Test Description') {
  const result = await testPool.query(
    'INSERT INTO foods (restaurant_email, title, description) VALUES ($1, $2, $3) RETURNING *',
    [restaurantEmail, title, description]
  );
  
  return result.rows[0];
}

// Function to clear test data
async function clearTestData() {
  // Clear in correct order to avoid foreign key constraints
  await testPool.query('DELETE FROM foods');
  await testPool.query('DELETE FROM otps');
  await testPool.query('DELETE FROM users');
}

// Function to close test database connection
async function closeTestDatabase() {
  await testPool.end();
}

export {
  testPool,
  createTestUser,
  createTestFood,
  clearTestData,
  closeTestDatabase
};
// Jest setup file for E2E tests
// This file is executed before each test file

// Set default test timeout
jest.setTimeout(30000);

// Global test setup
beforeAll(() => {
  // Set test environment variables if not already set
  if (!process.env.DATABASE_URL) {
    process.env.DATABASE_URL =
      'postgresql://postgres:postgres@localhost:5433/sbom_store_test';
  }
  if (!process.env.PORT) {
    process.env.PORT = '3001';
  }
  if (!process.env.CORS_ORIGIN) {
    process.env.CORS_ORIGIN = 'http://localhost:5173';
  }
});

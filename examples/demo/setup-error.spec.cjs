// Intentionally fails before test execution to demonstrate suite-level errors.
throw new Error(
  'Intentional demo setup error: DATABASE_URL is not configured for the optional integration environment'
);

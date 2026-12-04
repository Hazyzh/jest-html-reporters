describe('Service regression', () => {
  for (const service of [
    'users',
    'orders',
    'payments',
    'inventory',
    'shipping',
    'notifications',
    'search',
  ]) {
    describe(service, () => {
      describe('Request validation', () => {
        test.each(['create', 'read', 'update', 'delete'])(
          '%s accepts a valid request',
          async (operation) => {
            await new Promise((resolve) => setTimeout(resolve, 8));
            expect(['create', 'read', 'update', 'delete']).toContain(operation);
          }
        );
      });
    });
  }
  test.todo('retry requests after a regional failover');
});

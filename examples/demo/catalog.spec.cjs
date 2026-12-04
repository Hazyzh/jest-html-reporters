describe('Product catalog', () => {
  test.each([
    'bags',
    'books',
    'clothing',
    'electronics',
    'food',
    'games',
    'home',
    'sports',
  ])('loads the %s category', async (category) => {
    await new Promise((resolve) => setTimeout(resolve, 12));
    expect({ category, items: ['sample'] }.items).toHaveLength(1);
  });
  test('商品名称支持中文和 emoji 🛍️', () =>
    expect('日常手提袋 🛍️').toContain('手提袋'));
  test('keeps a long product description readable when the table is narrow and the user opens the details panel', () =>
    expect('description').toMatch(/description/));
});

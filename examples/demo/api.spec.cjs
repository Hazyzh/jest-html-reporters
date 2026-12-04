const { addMsg } = require('../../helper.js');
describe('API responses', () => {
  test.each([200, 201, 202, 204, 206])(
    'accepts successful HTTP status %s',
    async (status) => {
      await new Promise((resolve) => setTimeout(resolve, 18));
      expect(status).toBeLessThan(300);
    }
  );
  test('intentional demo failure: upstream service returns 503', async () => {
    await addMsg({
      message: {
        requestId: 'demo-request-503',
        endpoint: '/orders',
        retryable: true,
      },
    });
    expect({ status: 503, message: 'Service unavailable' }).toEqual({
      status: 200,
      message: 'OK',
    });
  });
  test.skip('calls the optional external payment sandbox', () => {});
});

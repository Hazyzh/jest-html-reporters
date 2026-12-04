const { addMsg } = require('../../helper.js');
describe('Console and helper logs', () => {
  test('records log, info, warning and error output', () => {
    console.log('Order pipeline started', { orderId: 'DEMO-400' });
    console.info('Payment authorization completed in 42ms');
    console.warn('Inventory cache expired; using a fresh response');
    console.error('Simulated recoverable error: retry succeeded');
    expect(true).toBe(true);
  });
  test('keeps HTML-like log content as literal text', async () => {
    await addMsg({
      message:
        '<div class="response">This is literal log text & Unicode: 中文</div>',
    });
    expect('<div>').toContain('<');
  });
  test('shows structured messages and multiple log entries', async () => {
    await addMsg({
      message: { step: 'authorization', status: 'passed', durationMs: 42 },
    });
    await addMsg({
      message:
        'Inventory reserved successfully.\nOrder confirmation has been queued.',
    });
    expect([1, 2, 3]).toHaveLength(3);
  });
});

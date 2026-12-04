const fs = require('node:fs');
const path = require('node:path');
const { addMsg, addAttach } = require('../../helper.js');
const subtotal = (items) =>
  items.reduce((sum, item) => sum + item.price * item.quantity, 0);

describe('Checkout', () => {
  describe('Order totals', () => {
    test.each([
      [[], 0],
      [[{ price: 10, quantity: 1 }], 10],
      [[{ price: 10, quantity: 3 }], 30],
      [
        [
          { price: 5, quantity: 2 },
          { price: 8, quantity: 1 },
        ],
        18,
      ],
      [[{ price: 0, quantity: 2 }], 0],
      [[{ price: 12.5, quantity: 2 }], 25],
    ])('subtotal for %j equals %s', (items, expected) => {
      expect(subtotal(items)).toBe(expected);
    });
    test('free shipping for orders over 100', async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
      expect(subtotal([{ price: 50, quantity: 3 }]) >= 100).toBe(true);
    });
  });
  describe('Evidence and error details', () => {
    test('successful checkout with screenshot and structured log', async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
      console.log('Checkout request completed: status=200, order=DEMO-400');
      await addMsg({
        message: { orderId: 'DEMO-400', total: 29.99, status: 'confirmed' },
      });
      await addAttach({
        attach: fs.readFileSync(
          path.resolve(__dirname, '../../test/fixtures/attachment.svg')
        ),
        bufferFormat: 'svg',
        description:
          'Example checkout screenshot attached by the real Jest helper',
      });
      expect({ status: 'confirmed' }).toHaveProperty('status', 'confirmed');
    });
    test('intentional demo failure: unexpected checkout total', async () => {
      await addMsg({
        message:
          'Intentional failure for inspecting the error dialog; not a product regression.',
      });
      expect({ total: 32.99, currency: 'USD' }).toEqual({
        total: 29.99,
        currency: 'USD',
      });
    });
    test.skip('payment provider sandbox is unavailable', () => {});
    test.todo('apply a loyalty discount');
  });
});

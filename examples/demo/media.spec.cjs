const fs = require('node:fs');
const path = require('node:path');
const { addAttach, addMsg } = require('../../helper.js');
const image = path.resolve(__dirname, '../../test/fixtures/attachment.svg');
describe('Attachment formats', () => {
  test('shows multiple screenshot attachments', async () => {
    await addAttach({
      attach: image,
      description: 'Order confirmation — local image path',
    });
    await addAttach({
      attach: fs.readFileSync(image),
      bufferFormat: 'svg',
      description: 'Order confirmation — image buffer',
    });
    expect(fs.existsSync(image)).toBe(true);
  });
  test('plays an inline video attachment', async () => {
    await addMsg({
      message: 'A short recording attached by the real addAttach helper.',
    });
    await addAttach({
      attach: fs.readFileSync(path.join(__dirname, 'assets/checkout.webm')),
      bufferFormat: 'webm',
      description: 'Checkout confirmation recording',
    });
    expect(true).toBe(true);
  });
  test('downloads a text attachment', async () => {
    await addAttach({
      attach: Buffer.from('orderId,total,currency\nDEMO-400,29.99,USD\n'),
      bufferFormat: 'csv',
      description: 'Order export — downloadable CSV',
      fileCustomName: 'order-export',
    });
    expect(true).toBe(true);
  });
  test('keeps remote media as an explicit link', async () => {
    await addAttach({
      attach:
        'https://raw.githubusercontent.com/Hazyzh/jest-html-reporters/master/test/fixtures/attachment.svg',
      description: 'Remote screenshot: opened only when you follow the link',
    });
    expect(true).toBe(true);
  });
});

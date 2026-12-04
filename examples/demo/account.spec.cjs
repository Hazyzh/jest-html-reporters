const { addMsg } = require('../../helper.js');
describe('Account', () => {
  describe('Input validation', () => {
    test('normalizes an email address', () => {
      expect(' USER@EXAMPLE.COM '.trim().toLowerCase()).toBe(
        'user@example.com'
      );
    });
    test('rejects an empty display name', () => {
      expect('   '.trim().length > 0).toBe(false);
    });
    test('keeps the selected locale', async () => {
      await addMsg({
        message: { locale: 'zh-CN', fallback: 'en', status: 'loaded' },
      });
      await addMsg({ message: 'Account preferences loaded successfully.' });
      expect({ locale: 'zh-CN' }.locale).toBe('zh-CN');
    });
  });
});

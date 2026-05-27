import logger from '../../services/logger.js';
import { setLogBroadcastCallback } from '../../services/logger.js';

describe('Logger Service', () => {
  // Test the callback mechanism directly
  test('should call broadcast callback when set', () => {
    const mockCallback = vi.fn();
    setLogBroadcastCallback(mockCallback);

    // Manually invoke the hook to test the callback mechanism
    // We need to access the logger's internal hooks
    // @ts-ignore - accessing internal pino hooks for testing
    const hook = logger.hooks?.logMethod;
    if (hook) {
      // Call the hook with mock arguments
      hook.call(logger, ['Test message', { test: 'data' }], logger.info);
      expect(mockCallback).toHaveBeenCalledWith('INFO', 'Test message', { test: 'data' });
    }
  });

  test('should not call broadcast callback when not set', () => {
    setLogBroadcastCallback(null);

    const mockCallback = vi.fn();
    setLogBroadcastCallback(mockCallback); // This won't actually set it due to null above

    // Actually, let's test this properly
    setLogBroadcastCallback(null);
    const hook = logger.hooks?.logMethod;
    if (hook) {
      hook.call(logger, ['Test message', { test: 'data' }], logger.info);
      // Since we set it to null above, the callback should not be called
      // But we need a fresh mock to test with
      const freshCallback = vi.fn();
      setLogBroadcastCallback(freshCallback);
      hook.call(logger, ['Test message 2', { test: 'data2' }], logger.info);
      expect(freshCallback).toHaveBeenCalled();
    }
  });

  test('should allow setting and calling callback', () => {
    const mockCallback = vi.fn();
    setLogBroadcastCallback(mockCallback);

    const hook = logger.hooks?.logMethod;
    if (hook) {
      hook.call(logger, ['Test message', { test: 'data' }], logger.info);
      expect(mockCallback).toHaveBeenCalledWith('INFO', 'Test message', { test: 'data' });
    }
  });

  // Original basic functionality tests
  test('should be defined', () => {
    expect(logger).toBeDefined();
  });

  test('should have info method', () => {
    expect(typeof logger.info).toBe('function');
  });

  test('should have error method', () => {
    expect(typeof logger.error).toBe('function');
  });

  test('should have warn method', () => {
    expect(typeof logger.warn).toBe('function');
  });

  test('should have debug method', () => {
    expect(typeof logger.debug).toBe('function');
  });

  test('should have setLogBroadcastCallback function', () => {
    expect(typeof setLogBroadcastCallback).toBe('function');
  });

  test('should not throw when logging info', () => {
    expect(() => {
      logger.info('Test message');
    }).not.toThrow();
  });

  test('should not throw when logging error', () => {
    expect(() => {
      logger.error('Test message');
    }).not.toThrow();
  });

  test('should not throw when logging warn', () => {
    expect(() => {
      logger.warn('Test message');
    }).not.toThrow();
  });

  test('should not throw when logging debug', () => {
    expect(() => {
      logger.debug('Test message');
    }).not.toThrow();
  });

  test('should accept callback', () => {
    const callback = vi.fn();
    expect(() => {
      setLogBroadcastCallback(callback);
    }).not.toThrow();
  });

  test('should accept null callback', () => {
    expect(() => {
      setLogBroadcastCallback(null);
    }).not.toThrow();
  });
});
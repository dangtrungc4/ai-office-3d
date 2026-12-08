import { describe, expect, it, vi } from 'vitest';
import { closeWebSocketSafely } from '../../src/hooks/useOfficeSocket';

describe('closeWebSocketSafely', () => {
  it('defers close until open when WebSocket is CONNECTING', () => {
    const closeSpy = vi.fn();
    const fakeWs = {
      readyState: WebSocket.CONNECTING,
      onopen: vi.fn(),
      onmessage: vi.fn(),
      onerror: vi.fn(),
      onclose: vi.fn(),
      close: closeSpy,
    } as unknown as WebSocket;

    closeWebSocketSafely(fakeWs);

    expect(closeSpy).not.toHaveBeenCalled();
    expect(fakeWs.onmessage).toBeNull();
    expect(fakeWs.onerror).toBeNull();
    expect(fakeWs.onclose).toBeNull();
    expect(typeof fakeWs.onopen).toBe('function');

    fakeWs.onopen?.(new Event('open'));
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledWith(1000, 'Closed before ready');
  });

  it('closes immediately when WebSocket is OPEN', () => {
    const closeSpy = vi.fn();
    const fakeWs = {
      readyState: WebSocket.OPEN,
      onopen: vi.fn(),
      onmessage: vi.fn(),
      onerror: vi.fn(),
      onclose: vi.fn(),
      close: closeSpy,
    } as unknown as WebSocket;

    closeWebSocketSafely(fakeWs);

    expect(fakeWs.onopen).toBeNull();
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(closeSpy).toHaveBeenCalledWith(1000, 'Closed cleanly');
  });

  it('does not call close when WebSocket is already CLOSING or CLOSED', () => {
    const closeSpy = vi.fn();
    for (const readyState of [WebSocket.CLOSING, WebSocket.CLOSED]) {
      const fakeWs = {
        readyState,
        onopen: null,
        onmessage: null,
        onerror: null,
        onclose: null,
        close: closeSpy,
      } as unknown as WebSocket;

      closeWebSocketSafely(fakeWs);
    }

    expect(closeSpy).not.toHaveBeenCalled();
  });
});

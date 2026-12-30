import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ data: { syncRetryable: true, retrySync: async () => {} }, change: (_: string) => {} }));
vi.mock('react-native', () => ({ AppState: { addEventListener: (_: string, fn: (state: string) => void) => { m.change = fn; return { remove() { m.change = () => {}; } }; } } }));
vi.mock('@/components/contexts/DataContext', () => ({ useData: () => m.data }));

import { useSyncRetry } from '../components/useSyncRetry';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const Probe = () => { useSyncRetry(); return null; };
const retry = vi.fn(async () => {});
let tree: ReactTestRenderer;
const render = (syncRetryable: boolean) => act(async () => {
  m.data = { syncRetryable, retrySync: retry };
  if (tree) tree.update(<Probe />); else tree = create(<Probe />);
});
const pass = (seconds: number) => act(async () => { await vi.advanceTimersByTimeAsync(seconds * 1000); });

beforeEach(async () => { vi.useFakeTimers(); retry.mockClear(); await render(true); });
afterEach(async () => { await act(async () => { tree.unmount(); }); tree = undefined as never; vi.useRealTimers(); });

it('waits longer after every failure, up to five minutes', async () => {
  const waits = [30, 60, 120, 300, 300];
  for (const [i, wait] of waits.entries()) {
    await pass(wait - 1);
    expect(retry).toHaveBeenCalledTimes(i);
    await pass(1);
    expect(retry).toHaveBeenCalledTimes(i + 1);
  }
});

it('stops once the sync worked, and for errors that a retry cannot help', async () => {
  await render(false);
  await pass(1000);
  m.change('active');
  expect(retry).not.toHaveBeenCalled();
});

it('gets the records of other devices when the app comes back, but not after a short look at another app', async () => {
  await render(false);
  m.change('background');
  await pass(59);
  m.change('active');
  expect(retry).not.toHaveBeenCalled();
  m.change('inactive'); // iOS, on the way out and back in
  m.change('background');
  await pass(60);
  m.change('inactive');
  m.change('active');
  expect(retry).toHaveBeenCalledTimes(1);
  m.change('inactive'); // the notification panel
  await pass(100);
  m.change('active');
  expect(retry).toHaveBeenCalledTimes(1);
});

it('rests in the background, then retries at once and starts over at 30 seconds', async () => {
  await pass(30);
  m.change('background');
  await pass(1000);
  expect(retry).toHaveBeenCalledTimes(1);
  await act(async () => { m.change('active'); });
  expect(retry).toHaveBeenCalledTimes(2);
  await pass(30);
  expect(retry).toHaveBeenCalledTimes(3);
});

it('does not start a second retry while one is still running', async () => {
  let finish = () => {};
  retry.mockImplementationOnce(() => new Promise<void>(done => { finish = done; }));
  await pass(500);
  expect(retry).toHaveBeenCalledTimes(1);
  await act(async () => { finish(); });
  await pass(60);
  expect(retry).toHaveBeenCalledTimes(2);
});

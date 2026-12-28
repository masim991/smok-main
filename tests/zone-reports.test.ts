import { beforeEach, expect, it, vi } from 'vitest';

const insert = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { from: () => ({ insert }) } }));
import { reportZone } from '../lib/zoneReports';

beforeEach(() => insert.mockReset());

it('sends no empty note, which the server refuses', async () => {
  insert.mockResolvedValue({ error: null });
  expect(await reportZone('z', 'gone', '  ')).toBe('sent');
  expect(insert).toHaveBeenCalledWith({ zone_id: 'z', reason: 'gone', note: null });
});

it('tells a second report by the same member apart from a failure', async () => {
  insert.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
  expect(await reportZone('z', 'gone', '')).toBe('already');
  insert.mockResolvedValue({ error: { code: '42501', message: 'denied' } });
  await expect(reportZone('z', 'gone', '')).rejects.toMatchObject({ code: '42501' });
});

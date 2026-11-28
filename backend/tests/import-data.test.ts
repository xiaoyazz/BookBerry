import { z } from 'zod';
import { parseJsonl } from '../scripts/import-data';

const schema = z.object({ id: z.string(), rating: z.number().int().min(1).max(5) });

describe('parseJsonl', () => {
  it('keeps valid rows and reports rejected lines with reasons', () => {
    const content = [
      '{"id":"a","rating":5}',
      'not json',
      '',
      '{"id":"b","rating":9}',
      '{"id":"c","rating":1}',
    ].join('\n');

    const { rows, rejected } = parseJsonl(content, schema);

    expect(rows).toEqual([
      { id: 'a', rating: 5 },
      { id: 'c', rating: 1 },
    ]);
    expect(rejected.map((r) => r.line)).toEqual([2, 4]);
    expect(rejected[0].reason).toBe('invalid JSON');
    expect(rejected[1].reason).toMatch(/rating/);
  });
});

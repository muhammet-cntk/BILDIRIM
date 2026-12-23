import { describe, expect, it } from 'vitest';
import { maskCustomerName } from '@/lib/notifications/mask';

describe('maskCustomerName', () => {
  it('masks last name to initial with Turkish uppercase support', () => {
    expect(maskCustomerName('Ayşe Kaya')).toBe('Ayşe K.');
    expect(maskCustomerName('Mehmet şahin')).toBe('Mehmet Ş.');
    expect(maskCustomerName('Ali Can Yılmaz')).toBe('Ali Y.');
  });

  it('handles single-word names and empty values safely', () => {
    expect(maskCustomerName('Zeynep')).toBe('Zeynep');
    expect(maskCustomerName('  ')).toBe('Bir ziyaretçi');
    expect(maskCustomerName(null)).toBe('Bir ziyaretçi');
  });
});

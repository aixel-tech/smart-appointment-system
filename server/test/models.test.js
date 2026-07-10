import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { Service } from '../src/models/Service.js';
import { Provider } from '../src/models/Provider.js';
import { Block } from '../src/models/Block.js';
import { startTestDb, stopTestDb, clearDb } from './helpers/db.js';

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearDb);

describe('Service model', () => {
  it('accepts a valid service', async () => {
    const svc = await Service.create({ name: 'Checkup', durationMinutes: 30, price: 200000 });
    expect(svc.isActive).toBe(true);
  });

  it('rejects a non-multiple-of-30 duration (BR-1)', async () => {
    await expect(Service.create({ name: 'Odd', durationMinutes: 45, price: 100 })).rejects.toThrow();
  });

  it('rejects a negative or non-integer price', async () => {
    await expect(Service.create({ name: 'Neg', durationMinutes: 30, price: -1 })).rejects.toThrow();
    await expect(Service.create({ name: 'Float', durationMinutes: 30, price: 1.5 })).rejects.toThrow();
  });
});

describe('Provider model', () => {
  const base = { name: 'Dr. Ahmed', title: 'Dentist' };

  it('accepts valid weekly hours', async () => {
    const p = await Provider.create({
      ...base,
      weeklyHours: [{ weekday: 1, start: '09:00', end: '17:00' }],
    });
    expect(p.weeklyHours).toHaveLength(1);
  });

  it('rejects a bad HH:MM format', async () => {
    await expect(
      Provider.create({ ...base, weeklyHours: [{ weekday: 1, start: '9am', end: '17:00' }] })
    ).rejects.toThrow();
  });

  it('rejects start >= end', async () => {
    await expect(
      Provider.create({ ...base, weeklyHours: [{ weekday: 1, start: '17:00', end: '09:00' }] })
    ).rejects.toThrow();
  });

  it('rejects a weekday outside 0–6', async () => {
    await expect(
      Provider.create({ ...base, weeklyHours: [{ weekday: 7, start: '09:00', end: '17:00' }] })
    ).rejects.toThrow();
  });
});

describe('Block model', () => {
  const providerId = new mongoose.Types.ObjectId();

  it('accepts a valid block', async () => {
    const b = await Block.create({
      provider: providerId,
      start: new Date('2026-08-01T09:00:00Z'),
      end: new Date('2026-08-01T10:00:00Z'),
      reason: 'Lunch',
    });
    expect(b.reason).toBe('Lunch');
  });

  it('rejects end <= start', async () => {
    await expect(
      Block.create({
        provider: providerId,
        start: new Date('2026-08-01T10:00:00Z'),
        end: new Date('2026-08-01T09:00:00Z'),
      })
    ).rejects.toThrow();
  });
});

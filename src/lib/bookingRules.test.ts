import { describe, expect, it } from 'vitest';
import {
  MENTORIA_SLOTS,
  ROOM_SLOTS,
  validateBookingRequest,
} from './bookingRules';
import type { Booking, UserProfile } from '../types/booking';

const founderUser: UserProfile = {
  id: 'u-founder',
  fullName: 'Marina',
  email: 'marina@startup.ai',
  startupOrProject: 'PulseAI',
  role: 'founder',
};

const residenteUser: UserProfile = {
  id: 'u-residente',
  fullName: 'Lucas',
  email: 'lucas@usp.br',
  startupOrProject: 'BioTrack',
  role: 'residente',
};

const mentoradoUser: UserProfile = {
  id: 'u-mentorado',
  fullName: 'Beatriz',
  email: 'bia@builders.club',
  startupOrProject: 'EduFlow',
  role: 'mentorado',
};

describe('bookingRules', () => {
  it('gera blocos exatos de 30 minutos para salas e mentorias (13:30-16:30)', () => {
    expect(MENTORIA_SLOTS).toEqual(['13:30', '14:00', '14:30', '15:00', '15:30', '16:00']);
    expect(ROOM_SLOTS[0]).toBe('08:00');
    expect(ROOM_SLOTS[ROOM_SLOTS.length - 1]).toBe('18:30');
  });

  it('aprova automaticamente reservas de founder sem exigir justificativa', () => {
    const res = validateBookingRequest(
      {
        bookingDate: '2026-12-08',
        startTime: '10:00',
        bookingType: 'sala',
        resourceIds: ['sala-2'],
        title: 'Reunião com cliente',
      },
      founderUser,
      []
    );
    expect(res).toEqual({ ok: true, endTime: '10:30', status: 'approved' });
  });

  it('exige justificativa para residente e mentorado e coloca status pending', () => {
    const semJust = validateBookingRequest(
      {
        bookingDate: '2026-12-07',
        startTime: '14:00',
        bookingType: 'mentoria',
        resourceIds: ['mentoria-artur'],
        title: 'Mentoria GTM',
        justification: 'curta',
      },
      residenteUser,
      []
    );
    expect(semJust.ok).toBe(false);

    const comJust = validateBookingRequest(
      {
        bookingDate: '2026-12-07',
        startTime: '16:00',
        bookingType: 'mentoria',
        resourceIds: ['mentoria-artur'],
        title: 'Mentoria GTM',
        justification: 'Precisamos revisar estratégia de preços B2B com o Prof. Artur.',
      },
      mentoradoUser,
      []
    );
    expect(comJust).toEqual({ ok: true, endTime: '16:30', status: 'pending' });
  });

  it('bloqueia mentoria fora de segunda-feira', () => {
    const tuesdayRes = validateBookingRequest(
      {
        bookingDate: '2026-12-08',
        startTime: '14:00',
        bookingType: 'mentoria',
        resourceIds: ['mentoria-artur'],
        title: 'Mentoria na Terça',
      },
      founderUser,
      []
    );
    expect(tuesdayRes.ok).toBe(false);
  });

  it('bloqueia conflito quando mentoria conjunta (Artur + Gisele) ocupa o horário', () => {
    const existing: Booking[] = [
      {
        id: 'b-1',
        userId: founderUser.id,
        userName: founderUser.fullName,
        userRole: 'founder',
        userStartup: founderUser.startupOrProject,
        bookingDate: '2026-12-07',
        startTime: '13:30',
        endTime: '14:00',
        bookingType: 'mentoria',
        resourceIds: ['mentoria-artur', 'mentoria-gisele'],
        title: 'Review Conjunto',
        justification: '',
        status: 'approved',
        createdAt: '2026-12-07T10:00:00Z',
      },
    ];

    const conflictGisele = validateBookingRequest(
      {
        bookingDate: '2026-12-07',
        startTime: '13:30',
        bookingType: 'mentoria',
        resourceIds: ['mentoria-gisele'],
        title: 'Tentativa individual Gisele',
      },
      founderUser,
      existing
    );
    expect(conflictGisele.ok).toBe(false);

    const freeNextSlot = validateBookingRequest(
      {
        bookingDate: '2026-12-07',
        startTime: '14:00',
        bookingType: 'mentoria',
        resourceIds: ['mentoria-gisele'],
        title: 'Slot seguinte livre',
      },
      founderUser,
      existing
    );
    expect(freeNextSlot.ok).toBe(true);
  });

  it('permite reservar outra sala no mesmo horário e libera horário cancelado', () => {
    const existing: Booking[] = [
      {
        id: 'b-2',
        userId: founderUser.id,
        userName: founderUser.fullName,
        userRole: 'founder',
        userStartup: founderUser.startupOrProject,
        bookingDate: '2026-12-08',
        startTime: '09:00',
        endTime: '09:30',
        bookingType: 'sala',
        resourceIds: ['sala-2'],
        title: 'Call',
        justification: '',
        status: 'approved',
        createdAt: '2026-12-07T10:00:00Z',
      },
      {
        id: 'b-3',
        userId: founderUser.id,
        userName: founderUser.fullName,
        userRole: 'founder',
        userStartup: founderUser.startupOrProject,
        bookingDate: '2026-12-08',
        startTime: '09:00',
        endTime: '09:30',
        bookingType: 'sala',
        resourceIds: ['sala-3'],
        title: 'Call Cancelada',
        justification: '',
        status: 'cancelled',
        createdAt: '2026-12-07T10:00:00Z',
      },
    ];

    const sala3Ok = validateBookingRequest(
      {
        bookingDate: '2026-12-08',
        startTime: '09:00',
        bookingType: 'sala',
        resourceIds: ['sala-3'],
        title: 'Nova Call Sala 3',
      },
      founderUser,
      existing
    );
    expect(sala3Ok.ok).toBe(true);
  });

  it('permite reservar sala por 1 hora (60 min) e bloqueia o bloco intermediário e mentorias de 1h', () => {
    const oneHourOk = validateBookingRequest(
      {
        bookingDate: '2026-12-08',
        startTime: '10:00',
        durationMinutes: 60,
        bookingType: 'sala',
        resourceIds: ['sala-2'],
        title: 'Workshop de Produto',
      },
      founderUser,
      []
    );
    expect(oneHourOk).toEqual({ ok: true, endTime: '11:00', status: 'approved' });

    const existingOneHour: Booking[] = [
      {
        id: 'b-1h',
        userId: founderUser.id,
        userName: founderUser.fullName,
        userRole: 'founder',
        userStartup: founderUser.startupOrProject,
        bookingDate: '2026-12-08',
        startTime: '10:00',
        endTime: '11:00',
        bookingType: 'sala',
        resourceIds: ['sala-2'],
        title: 'Workshop de Produto',
        justification: '',
        status: 'approved',
        createdAt: '2026-12-07T10:00:00Z',
      },
    ];

    const conflictSecondHalf = validateBookingRequest(
      {
        bookingDate: '2026-12-08',
        startTime: '10:30',
        bookingType: 'sala',
        resourceIds: ['sala-2'],
        title: 'Tentativa no meio',
      },
      founderUser,
      existingOneHour
    );
    expect(conflictSecondHalf.ok).toBe(false);

    const mentoria1hBlocked = validateBookingRequest(
      {
        bookingDate: '2026-12-08',
        startTime: '13:30',
        durationMinutes: 60,
        bookingType: 'mentoria',
        resourceIds: ['mentoria-artur'],
        title: 'Mentoria longa',
      },
      founderUser,
      []
    );
    expect(mentoria1hBlocked.ok).toBe(false);
  });
});

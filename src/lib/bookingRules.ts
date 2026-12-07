import type { Booking, BookingStatus, CreateBookingInput, Resource, ResourceType, UserProfile, UserRole } from '../types/booking';

export const OCEAN_RESOURCES: Resource[] = [
  {
    id: 'sala-2',
    name: 'Sala 2',
    type: 'sala',
    description: 'TV 55", quadro branco e mesa para até 6 pessoas',
    capacity: 6,
    active: true,
  },
  {
    id: 'sala-3',
    name: 'Sala 3',
    type: 'sala',
    description: 'Espaço reservado para calls e alinhamentos rápidos',
    capacity: 4,
    active: true,
  },
  {
    id: 'sala-4',
    name: 'Sala 4',
    type: 'sala',
    description: 'Sala ampla para reuniões de squad e pitch decks',
    capacity: 8,
    active: true,
  },
  {
    id: 'mentoria-artur',
    name: 'Prof. Artur Vilas Boas',
    type: 'mentoria',
    description: 'Estratégia, GTM, Pitch & Cap Table (Segundas, 13:30–16:30)',
    capacity: 1,
    active: true,
  },
  {
    id: 'mentoria-gisele',
    name: 'Prof. Gisele',
    type: 'mentoria',
    description: 'Produto, Pesquisa & Desenvolvimento (Segundas, 13:30–16:30)',
    capacity: 1,
    active: true,
  },
];

export const ROOM_SLOTS: string[] = generateSlots('08:00', '19:00', 30);
export const MENTORIA_SLOTS: string[] = generateSlots('13:30', '16:30', 30);

export function isMonday(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 1;
}

export function getNextMonday(fromIsoDate: string): string {
  const [y, m, d] = fromIsoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  const diff = day === 1 ? 0 : (8 - day) % 7 || 7;
  dt.setDate(dt.getDate() + diff);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function generateSlots(startHHMM: string, endHHMM: string, stepMinutes: number): string[] {
  const startMin = toMinutes(startHHMM);
  const endMin = toMinutes(endHHMM);
  const slots: string[] = [];
  for (let m = startMin; m + stepMinutes <= endMin; m += stepMinutes) {
    slots.push(fromMinutes(m));
  }
  return slots;
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutes(hhmm: string, minutes: number): string {
  return fromMinutes(toMinutes(hhmm) + minutes);
}

export function getSlotsForType(type: ResourceType): string[] {
  return type === 'mentoria' ? MENTORIA_SLOTS : ROOM_SLOTS;
}

export function isAutoApprovedRole(role: UserRole): boolean {
  return role === 'founder' || role === 'admin';
}

export function determineInitialStatus(role: UserRole): BookingStatus {
  return isAutoApprovedRole(role) ? 'approved' : 'pending';
}

export function hasTimeAndResourceConflict(
  existing: Pick<Booking, 'bookingDate' | 'startTime' | 'endTime' | 'resourceIds' | 'status'>,
  candidate: { bookingDate: string; startTime: string; endTime: string; resourceIds: string[] }
): boolean {
  if (existing.status !== 'approved' && existing.status !== 'pending') {
    return false;
  }
  if (existing.bookingDate !== candidate.bookingDate) {
    return false;
  }
  const existingStart = toMinutes(existing.startTime);
  const existingEnd = toMinutes(existing.endTime);
  const candStart = toMinutes(candidate.startTime);
  const candEnd = toMinutes(candidate.endTime);

  const timeOverlaps = existingStart < candEnd && existingEnd > candStart;
  if (!timeOverlaps) {
    return false;
  }

  return existing.resourceIds.some((id) => candidate.resourceIds.includes(id));
}

export function validateBookingRequest(
  input: CreateBookingInput,
  user: UserProfile,
  existingBookings: Booking[]
): { ok: true; endTime: string; status: BookingStatus } | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 3) {
    return { ok: false, error: 'Informe um título para a reserva (mín. 3 caracteres).' };
  }

  if (!input.resourceIds.length) {
    return { ok: false, error: 'Selecione pelo menos uma sala ou mentor.' };
  }

  const allowedSlots = getSlotsForType(input.bookingType);
  if (input.bookingType === 'mentoria' && !isMonday(input.bookingDate)) {
    return {
      ok: false,
      error: 'Mentorias com Prof. Artur e Prof. Gisele acontecem apenas às segundas-feiras (13:30–16:30).',
    };
  }

  if (!allowedSlots.includes(input.startTime)) {
    return {
      ok: false,
      error:
        input.bookingType === 'mentoria'
          ? 'Mentorias ocorrem apenas em blocos de 30 min às segundas-feiras entre 13:30 e 16:30.'
          : 'Horário inválido para reserva de sala (blocos de 30 min entre 08:00 e 19:00).',
    };
  }

  if (input.bookingType === 'sala') {
    if (input.resourceIds.length !== 1 || !['sala-2', 'sala-3', 'sala-4'].includes(input.resourceIds[0])) {
      return { ok: false, error: 'Selecione exatamente uma sala válida (Sala 2, Sala 3 ou Sala 4).' };
    }
  } else {
    const validMentors = input.resourceIds.every((id) => id === 'mentoria-artur' || id === 'mentoria-gisele');
    if (!validMentors) {
      return { ok: false, error: 'Selecione Prof. Artur, Prof. Gisele ou ambos.' };
    }
  }

  const duration = input.durationMinutes ?? 30;
  if (duration !== 30 && duration !== 60) {
    return { ok: false, error: 'Duração permitida: 30 min ou 1 hora.' };
  }

  if (duration === 60 && input.bookingType !== 'sala') {
    return { ok: false, error: 'Reservas de 1 hora são permitidas apenas para salas de reunião.' };
  }

  const endTime = addMinutes(input.startTime, duration);
  if (input.bookingType === 'sala' && toMinutes(endTime) > toMinutes('19:00')) {
    return { ok: false, error: 'Reserva de 1 hora ultrapassa o horário limite de 19:00.' };
  }

  if (!isAutoApprovedRole(user.role)) {
    const just = (input.justification ?? '').trim();
    if (just.length < 10) {
      return {
        ok: false,
        error: 'Residentes e mentorados precisam informar a justificativa/razão da reunião (mín. 10 caracteres).',
      };
    }
  }

  const conflict = existingBookings.find((b) =>
    hasTimeAndResourceConflict(b, {
      bookingDate: input.bookingDate,
      startTime: input.startTime,
      endTime,
      resourceIds: input.resourceIds,
    })
  );

  if (conflict) {
    return {
      ok: false,
      error: `Conflito de horário: já existe uma reserva (${conflict.status === 'approved' ? 'confirmada' : 'aguardando aprovação'}) nesse bloco de 30 min.`,
    };
  }

  return {
    ok: true,
    endTime,
    status: determineInitialStatus(user.role),
  };
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatRoleLabel(role: UserRole): string {
  switch (role) {
    case 'founder':
      return 'Founder';
    case 'residente':
      return 'Residente';
    case 'mentorado':
      return 'Mentorado / Builder';
    case 'admin':
      return 'Admin (Daniel)';
  }
}

export function getResourceNames(resourceIds: string[]): string {
  return resourceIds
    .map((id) => OCEAN_RESOURCES.find((r) => r.id === id)?.name ?? id)
    .join(' + ');
}

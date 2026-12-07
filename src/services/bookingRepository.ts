import {
  OCEAN_RESOURCES,
  getTodayISO,
  validateBookingRequest,
} from '../lib/bookingRules';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import type { Booking, CreateBookingInput, Resource, UserProfile, UserRole } from '../types/booking';

const STORAGE_BOOKINGS_KEY = 'ocean_agenda_bookings_v1';
const STORAGE_USER_KEY = 'ocean_agenda_demo_user_v1';

export const DEMO_USERS: UserProfile[] = [
  {
    id: 'demo-founder-1',
    fullName: 'Marina Costa',
    email: 'marina@startup.ai',
    startupOrProject: 'PulseAI',
    role: 'founder',
  },
  {
    id: 'demo-residente-1',
    fullName: 'Lucas Andrade',
    email: 'lucas@usp.br',
    startupOrProject: 'BioTrack Ocean',
    role: 'residente',
  },
  {
    id: 'demo-mentorado-1',
    fullName: 'Beatriz Lima',
    email: 'beatriz@builders.club',
    startupOrProject: 'EduFlow',
    role: 'mentorado',
  },
  {
    id: 'demo-admin-daniel',
    fullName: 'Daniel',
    email: 'daniel@ocean.usp.br',
    startupOrProject: 'Gestão Samsung Ocean',
    role: 'admin',
  },
];

function createSeedBookings(): Booking[] {
  const today = getTodayISO();
  return [
    {
      id: 'seed-1',
      userId: 'demo-founder-1',
      userName: 'Marina Costa',
      userRole: 'founder',
      userStartup: 'PulseAI',
      bookingDate: today,
      startTime: '10:00',
      endTime: '10:30',
      bookingType: 'sala',
      resourceIds: ['sala-2'],
      title: 'Sync com investidor anjo',
      justification: '',
      status: 'approved',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'seed-2',
      userId: 'demo-residente-1',
      userName: 'Lucas Andrade',
      userRole: 'residente',
      userStartup: 'BioTrack Ocean',
      bookingDate: today,
      startTime: '14:00',
      endTime: '14:30',
      bookingType: 'mentoria',
      resourceIds: ['mentoria-artur', 'mentoria-gisele'],
      title: 'Validação de modelo B2B e MVP',
      justification: 'Precisamos alinhar estratégia de precificação B2B com o Prof. Artur e escopo técnico do piloto com a Prof. Gisele.',
      status: 'pending',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'seed-3',
      userId: 'demo-mentorado-1',
      userName: 'Beatriz Lima',
      userRole: 'mentorado',
      userStartup: 'EduFlow',
      bookingDate: today,
      startTime: '15:00',
      endTime: '15:30',
      bookingType: 'sala',
      resourceIds: ['sala-4'],
      title: 'Ensaio de Pitch Deck',
      justification: 'Ensaio geral da apresentação para o Demo Day da próxima semana com os 3 cofounders.',
      status: 'pending',
      createdAt: new Date().toISOString(),
    },
  ];
}

function loadLocalBookings(): Booking[] {
  const raw = localStorage.getItem(STORAGE_BOOKINGS_KEY);
  if (!raw) {
    const seed = createSeedBookings();
    localStorage.setItem(STORAGE_BOOKINGS_KEY, JSON.stringify(seed));
    return seed;
  }
  try {
    return JSON.parse(raw) as Booking[];
  } catch {
    const seed = createSeedBookings();
    localStorage.setItem(STORAGE_BOOKINGS_KEY, JSON.stringify(seed));
    return seed;
  }
}

function saveLocalBookings(bookings: Booking[]): void {
  localStorage.setItem(STORAGE_BOOKINGS_KEY, JSON.stringify(bookings));
}

export function getDemoUser(): UserProfile {
  const savedId = localStorage.getItem(STORAGE_USER_KEY);
  return DEMO_USERS.find((u) => u.id === savedId) ?? DEMO_USERS[0];
}

export function setDemoUser(userId: string): UserProfile {
  const found = DEMO_USERS.find((u) => u.id === userId) ?? DEMO_USERS[0];
  localStorage.setItem(STORAGE_USER_KEY, found.id);
  return found;
}

export async function fetchResources(): Promise<Resource[]> {
  if (!isSupabaseConfigured || !supabase) {
    return OCEAN_RESOURCES;
  }
  const { data, error } = await supabase
    .from('resources')
    .select('*')
    .eq('active', true)
    .order('type', { ascending: false })
    .order('name', { ascending: true });

  if (error || !data) {
    return OCEAN_RESOURCES;
  }
  return data.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    description: r.description,
    capacity: r.capacity ?? 1,
    active: r.active,
  }));
}

export async function fetchBookings(date?: string): Promise<Booking[]> {
  if (!isSupabaseConfigured || !supabase) {
    const all = loadLocalBookings();
    return date ? all.filter((b) => b.bookingDate === date) : all;
  }

  let query = supabase
    .from('bookings')
    .select('*, profiles!bookings_user_id_fkey(full_name, role, startup_or_project)')
    .order('booking_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (date) {
    query = query.eq('booking_date', date);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row: Record<string, unknown>) => {
    const profile = (row.profiles as Record<string, unknown> | null) ?? {};
    return {
      id: String(row.id),
      userId: String(row.user_id),
      userName: String(profile.full_name ?? 'Usuário'),
      userRole: (profile.role as UserRole) ?? 'mentorado',
      userStartup: String(profile.startup_or_project ?? ''),
      bookingDate: String(row.booking_date),
      startTime: String(row.start_time).slice(0, 5),
      endTime: String(row.end_time).slice(0, 5),
      bookingType: row.booking_type as 'sala' | 'mentoria',
      resourceIds: (row.resource_ids as string[]) ?? [],
      title: String(row.title),
      justification: String(row.justification ?? ''),
      status: row.status as Booking['status'],
      reviewedBy: row.reviewed_by ? String(row.reviewed_by) : undefined,
      reviewedAt: row.reviewed_at ? String(row.reviewed_at) : undefined,
      rejectionReason: row.rejection_reason ? String(row.rejection_reason) : undefined,
      createdAt: String(row.created_at),
    };
  });
}

export async function createBooking(
  input: CreateBookingInput,
  user: UserProfile
): Promise<Booking> {
  const existing = await fetchBookings(input.bookingDate);
  const validation = validateBookingRequest(input, user, existing);

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  if (!isSupabaseConfigured || !supabase) {
    const newBooking: Booking = {
      id: `local-${crypto.randomUUID()}`,
      userId: user.id,
      userName: user.fullName,
      userRole: user.role,
      userStartup: user.startupOrProject,
      bookingDate: input.bookingDate,
      startTime: input.startTime,
      endTime: validation.endTime,
      bookingType: input.bookingType,
      resourceIds: input.resourceIds,
      title: input.title.trim(),
      justification: (input.justification ?? '').trim(),
      status: validation.status,
      reviewedAt: validation.status === 'approved' ? new Date().toISOString() : undefined,
      createdAt: new Date().toISOString(),
    };
    const all = loadLocalBookings();
    saveLocalBookings([...all, newBooking]);
    return newBooking;
  }

  const { data, error } = await supabase
    .from('bookings')
    .insert({
      user_id: user.id,
      booking_date: input.bookingDate,
      start_time: `${input.startTime}:00`,
      end_time: `${validation.endTime}:00`,
      booking_type: input.bookingType,
      resource_ids: input.resourceIds,
      title: input.title.trim(),
      justification: (input.justification ?? '').trim(),
      status: validation.status,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? 'Erro ao criar reserva no Supabase.');
  }

  return {
    id: String(data.id),
    userId: user.id,
    userName: user.fullName,
    userRole: user.role,
    userStartup: user.startupOrProject,
    bookingDate: String(data.booking_date),
    startTime: String(data.start_time).slice(0, 5),
    endTime: String(data.end_time).slice(0, 5),
    bookingType: data.booking_type,
    resourceIds: data.resource_ids,
    title: data.title,
    justification: data.justification ?? '',
    status: data.status,
    createdAt: data.created_at,
  };
}

export async function reviewBooking(
  bookingId: string,
  decision: 'approved' | 'rejected',
  adminUser: UserProfile,
  rejectionReason = ''
): Promise<void> {
  if (adminUser.role !== 'admin') {
    throw new Error('Apenas o Daniel (Admin) pode aprovar ou rejeitar reservas.');
  }
  if (decision === 'rejected' && rejectionReason.trim().length < 5) {
    throw new Error('Informe o motivo da recusa (mín. 5 caracteres).');
  }

  if (!isSupabaseConfigured || !supabase) {
    const all = loadLocalBookings();
    const updated = all.map((b) =>
      b.id === bookingId
        ? {
            ...b,
            status: decision,
            reviewedBy: adminUser.id,
            reviewedAt: new Date().toISOString(),
            rejectionReason: decision === 'rejected' ? rejectionReason.trim() : '',
          }
        : b
    );
    saveLocalBookings(updated);
    return;
  }

  const { error } = await supabase
    .from('bookings')
    .update({
      status: decision,
      reviewed_by: adminUser.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: decision === 'rejected' ? rejectionReason.trim() : '',
    })
    .eq('id', bookingId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function cancelBooking(bookingId: string, user: UserProfile): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const all = loadLocalBookings();
    const target = all.find((b) => b.id === bookingId);
    if (!target) return;
    if (target.userId !== user.id && user.role !== 'admin') {
      throw new Error('Sem permissão para cancelar esta reserva.');
    }
    saveLocalBookings(
      all.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b))
    );
    return;
  }

  const { error } = await supabase
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', bookingId);

  if (error) {
    throw new Error(error.message);
  }
}

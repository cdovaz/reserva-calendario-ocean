import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  ListChecks,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AuthGate } from './components/AuthGate';
import { BookingModal } from './components/BookingModal';
import { CalendarGrid } from './components/CalendarGrid';
import { HomeBookingSheet } from './components/HomeBookingSheet';
import { MyBookings } from './components/MyBookings';
import { formatRoleLabel, getTodayISO } from './lib/bookingRules';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import {
  DEMO_USERS,
  cancelBooking,
  createBooking,
  fetchBookings,
  fetchResources,
  getDemoUser,
  reviewBooking,
  setDemoUser,
} from './services/bookingRepository';
import type { Booking, CreateBookingInput, Resource, ResourceType, UserProfile } from './types/booking';

type AppTab = 'home' | 'calendar' | 'mine' | 'admin';
type ThemeMode = 'light' | 'dark';

const STORAGE_THEME_KEY = 'ocean_agenda_theme_v1';

function shiftDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatWeekdayShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('pt-BR', { weekday: 'short' });
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() =>
    isSupabaseConfigured ? null : getDemoUser()
  );
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO);
  const [calendarMode, setCalendarMode] = useState<ResourceType>('sala');
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [resources, setResources] = useState<Resource[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; variant: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [modalState, setModalState] = useState<{
    open: boolean;
    time: string;
    resourceId: string;
    type: ResourceType;
  }>({
    open: false,
    time: '09:00',
    resourceId: 'sala-2',
    type: 'sala',
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  }, [theme]);

  const loadSupabaseProfile = useCallback(async () => {
    if (!supabase) return;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      setCurrentUser(null);
      setAuthChecked(true);
      return;
    }
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (profile) {
      setCurrentUser({
        id: profile.id,
        fullName: profile.full_name,
        email: profile.email,
        startupOrProject: profile.startup_or_project ?? '',
        role: profile.role,
      });
    }
    setAuthChecked(true);
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [resList, bookList] = await Promise.all([fetchResources(), fetchBookings()]);
      setResources(resList);
      setBookings(bookList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) {
      loadSupabaseProfile();
    }
  }, [loadSupabaseProfile]);

  useEffect(() => {
    if (currentUser) {
      refreshData();
    }
  }, [currentUser, refreshData]);

  const showToast = (msg: string, variant: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ msg, variant });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] text-sm text-[#475A80] dark:bg-[#061028] dark:text-[#9FB4DE]">
        Carregando sessão...
      </div>
    );
  }

  if (!currentUser) {
    return <AuthGate onAuthenticated={loadSupabaseProfile} />;
  }

  const today = getTodayISO();
  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const modeLabel =
    currentUser.role === 'founder'
      ? 'Founder Mode'
      : currentUser.role === 'admin'
      ? 'Admin Mode'
      : currentUser.role === 'residente'
      ? 'Residente'
      : 'Mentorado';

  const handleCreateBooking = async (input: CreateBookingInput) => {
    const created = await createBooking(input, currentUser);
    await refreshData();
    showToast(
      created.status === 'approved'
        ? 'Reserva confirmada automaticamente!'
        : 'Solicitação enviada para aprovação do Daniel.'
    );
  };

  const handleApprove = async (bookingId: string) => {
    await reviewBooking(bookingId, 'approved', currentUser);
    await refreshData();
    showToast('Reserva aprovada!');
  };

  const handleReject = async (bookingId: string, reason: string) => {
    await reviewBooking(bookingId, 'rejected', currentUser, reason);
    await refreshData();
    showToast('Reserva recusada.');
  };

  const handleCancel = async (bookingId: string) => {
    try {
      await cancelBooking(bookingId, currentUser);
      await refreshData();
      showToast('Reserva cancelada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao cancelar reserva.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] pb-20 text-[#0A1A3F] transition-colors dark:bg-[#061028] dark:text-[#F4F7FF] sm:pb-8">
      {/* Header compacto mobile-first */}
      <header className="sticky top-0 z-30 border-b border-[#DDE5F4] bg-white/95 backdrop-blur-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0A1A3F] text-[#6FA8FF] shadow-xs dark:bg-[#6FA8FF] dark:text-[#0A1A3F]">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-[#0A1A3F] dark:text-[#F4F7FF]">
                Ocean Agenda
              </h1>
              <p className="text-[11px] font-medium text-[#475A80] dark:text-[#6FA8FF]">
                {modeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Botão Tema Claro / Escuro */}
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
              title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
              className="rounded-xl border border-[#DDE5F4] bg-[#F5F7FB] p-2 text-[#0A1A3F] transition hover:border-[#6FA8FF] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#FFAA8A]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {!isSupabaseConfigured ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#DDE5F4] bg-[#F5F7FB] px-2.5 py-1.5 dark:border-[#1E356B] dark:bg-[#112554]">
                <UserCheck className="h-3.5 w-3.5 text-[#3B76E1] dark:text-[#6FA8FF]" />
                <select
                  aria-label="Selecionar perfil de demonstração"
                  value={currentUser.id}
                  onChange={(e) => {
                    const next = setDemoUser(e.target.value);
                    setCurrentUser(next);
                    if (next.role !== 'admin' && activeTab === 'admin') {
                      setActiveTab('home');
                    }
                  }}
                  className="max-w-[130px] sm:max-w-none bg-transparent text-xs font-semibold text-[#0A1A3F] focus:outline-none dark:text-[#F4F7FF]"
                >
                  {DEMO_USERS.map((u) => (
                    <option key={u.id} value={u.id} className="bg-white text-[#0A1A3F] dark:bg-[#0A1A3F] dark:text-[#F4F7FF]">
                      {u.fullName} ({formatRoleLabel(u.role)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">
                  {currentUser.fullName}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await supabase?.auth.signOut();
                    setCurrentUser(null);
                  }}
                  className="rounded-lg border border-[#DDE5F4] p-1.5 text-[#475A80] hover:bg-[#F5F7FB] dark:border-[#1E356B] dark:text-[#9FB4DE] dark:hover:bg-[#112554]"
                  title="Sair"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-3 py-4 sm:px-6 sm:py-6">
        {/* Navegação desktop/tablet */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-[#DDE5F4] bg-white p-1 dark:border-[#1E356B] dark:bg-[#0A1A3F]">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'home'
                  ? 'bg-[#0A1A3F] text-white dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                  : 'text-[#475A80] hover:text-[#0A1A3F] dark:text-[#9FB4DE] dark:hover:text-white'
              }`}
            >
              Reservar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'calendar'
                  ? 'bg-[#0A1A3F] text-white dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                  : 'text-[#475A80] hover:text-[#0A1A3F] dark:text-[#9FB4DE] dark:hover:text-white'
              }`}
            >
              Grade do Dia
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'mine'
                  ? 'bg-[#0A1A3F] text-white dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                  : 'text-[#475A80] hover:text-[#0A1A3F] dark:text-[#9FB4DE] dark:hover:text-white'
              }`}
            >
              Minhas Reservas
            </button>
            {currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeTab === 'admin'
                    ? 'bg-[#0A1A3F] text-[#FFAA8A] dark:bg-[#FFAA8A] dark:text-[#0A1A3F]'
                    : 'text-[#475A80] hover:text-[#0A1A3F] dark:text-[#9FB4DE] dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Painel Daniel
                {pendingCount > 0 && (
                  <span className="rounded-full bg-[#FFAA8A] px-1.5 py-0.2 text-[10px] font-bold text-[#0A1A3F]">
                    {pendingCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Controles extras da Grade do Dia */}
        {activeTab === 'calendar' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 rounded-xl border border-[#DDE5F4] bg-white p-1 dark:border-[#1E356B] dark:bg-[#0A1A3F]">
              <button
                type="button"
                onClick={() => setCalendarMode('sala')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  calendarMode === 'sala'
                    ? 'bg-[#6FA8FF]/20 text-[#0A1A3F] dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                    : 'text-[#475A80] hover:text-[#0A1A3F] dark:text-[#9FB4DE]'
                }`}
              >
                Salas 2, 3 e 4
              </button>
              <button
                type="button"
                onClick={() => setCalendarMode('mentoria')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  calendarMode === 'mentoria'
                    ? 'bg-[#6FA8FF]/20 text-[#0A1A3F] dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                    : 'text-[#475A80] hover:text-[#0A1A3F] dark:text-[#9FB4DE]'
                }`}
              >
                Mentorias (Seg · 13:30–16:30)
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-[#DDE5F4] bg-white px-2 py-1 dark:border-[#1E356B] dark:bg-[#0A1A3F]">
              <button
                type="button"
                onClick={() => setSelectedDate(shiftDate(selectedDate, -1))}
                className="rounded-lg p-1 text-[#475A80] hover:bg-[#F5F7FB] dark:text-[#9FB4DE] dark:hover:bg-[#112554]"
                aria-label="Dia anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-1 text-xs font-semibold capitalize text-[#475A80] dark:text-[#6FA8FF]">
                {formatWeekdayShort(selectedDate)}
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent px-1 text-xs font-semibold text-[#0A1A3F] focus:outline-none dark:text-[#F4F7FF]"
              />
              <button
                type="button"
                onClick={() => setSelectedDate(shiftDate(selectedDate, 1))}
                className="rounded-lg p-1 text-[#475A80] hover:bg-[#F5F7FB] dark:text-[#9FB4DE] dark:hover:bg-[#112554]"
                aria-label="Próximo dia"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedDate !== today && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(today)}
                  className="ml-1 rounded-lg bg-[#6FA8FF]/20 px-2 py-1 text-[11px] font-semibold text-[#0A1A3F] hover:bg-[#6FA8FF]/30 dark:bg-[#6FA8FF] dark:text-[#0A1A3F]"
                >
                  Hoje
                </button>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#DDE5F4] bg-white p-12 text-center text-sm text-[#475A80] dark:border-[#1E356B] dark:bg-[#0A1A3F] dark:text-[#9FB4DE]">
            Carregando agenda...
          </div>
        ) : activeTab === 'home' ? (
          <HomeBookingSheet
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
            bookings={bookings}
            currentUser={currentUser}
            onSubmitBooking={handleCreateBooking}
            onOpenMyBookings={() => setActiveTab('mine')}
          />
        ) : activeTab === 'calendar' ? (
          <CalendarGrid
            date={selectedDate}
            mode={calendarMode}
            resources={resources}
            bookings={bookings}
            currentUser={currentUser}
            onSelectEmptySlot={(time, resourceId, type) =>
              setModalState({ open: true, time, resourceId, type })
            }
            onOpenMyBookings={() => setActiveTab('mine')}
          />
        ) : activeTab === 'mine' ? (
          <MyBookings bookings={bookings} currentUser={currentUser} onCancel={handleCancel} />
        ) : (
          <AdminPanel
            bookings={bookings}
            onApprove={handleApprove}
            onReject={handleReject}
          />
        )}
      </main>

      {/* Bottom Navigation Bar fixa no Mobile */}
      <nav
        aria-label="Navegação principal mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DDE5F4] bg-white/95 backdrop-blur-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]/95 sm:hidden"
      >
        <div className="flex items-center justify-around py-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
              activeTab === 'home'
                ? 'text-[#0A1A3F] dark:text-[#6FA8FF]'
                : 'text-[#6B7CA0] dark:text-[#7E95C7]'
            }`}
          >
            <CalendarRange className="h-5 w-5" />
            <span>Reservar</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calendar')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
              activeTab === 'calendar'
                ? 'text-[#0A1A3F] dark:text-[#6FA8FF]'
                : 'text-[#6B7CA0] dark:text-[#7E95C7]'
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span>Grade</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mine')}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
              activeTab === 'mine'
                ? 'text-[#0A1A3F] dark:text-[#6FA8FF]'
                : 'text-[#6B7CA0] dark:text-[#7E95C7]'
            }`}
          >
            <ListChecks className="h-5 w-5" />
            <span>Minhas</span>
          </button>
          {currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold ${
                activeTab === 'admin'
                  ? 'text-[#0A1A3F] dark:text-[#FFAA8A]'
                  : 'text-[#6B7CA0] dark:text-[#7E95C7]'
              }`}
            >
              <ShieldCheck className="h-5 w-5" />
              <span>Daniel</span>
              {pendingCount > 0 && (
                <span className="absolute right-1.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FFAA8A] px-1 text-[9px] font-bold text-[#0A1A3F]">
                  {pendingCount}
                </span>
              )}
            </button>
          )}
        </div>
      </nav>

      {/* Toast Fixo */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-16 right-4 z-50 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg sm:bottom-4 ${
            toast.variant === 'error'
              ? 'border-[#FFAA8A] bg-[#FFF2EC] text-[#5A210D] dark:bg-[#3A1812] dark:text-[#FFAA8A]'
              : 'border-[#6FA8FF] bg-[#EDF4FF] text-[#0A1A3F] dark:bg-[#0A1A3F] dark:text-[#6FA8FF]'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {modalState.open && (
        <BookingModal
          isOpen={modalState.open}
          onClose={() => setModalState((s) => ({ ...s, open: false }))}
          onSubmit={handleCreateBooking}
          initialDate={selectedDate}
          initialTime={modalState.time}
          initialType={modalState.type}
          initialResourceId={modalState.resourceId}
          resources={resources}
          existingBookings={bookings}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

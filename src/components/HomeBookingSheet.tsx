import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  addMinutes,
  getNextMonday,
  getSlotsForType,
  getTodayISO,
  hasTimeAndResourceConflict,
  isAutoApprovedRole,
  isMonday,
  toMinutes,
} from '../lib/bookingRules';
import type { Booking, CreateBookingInput, ResourceType, UserProfile } from '../types/booking';

export interface ReservationChoice {
  value: string;
  label: string;
  shortLabel: string;
  bookingType: ResourceType;
  resourceIds: string[];
  helper: string;
}

export const RESERVATION_CHOICES: ReservationChoice[] = [
  {
    value: 'sala-2',
    label: 'Sala de reserva 2',
    shortLabel: 'Sala 2',
    bookingType: 'sala',
    resourceIds: ['sala-2'],
    helper: 'TV 55", quadro branco · até 6 pessoas (08:00–19:00)',
  },
  {
    value: 'sala-3',
    label: 'Sala de reserva 3',
    shortLabel: 'Sala 3',
    bookingType: 'sala',
    resourceIds: ['sala-3'],
    helper: 'Calls e alinhamentos rápidos · até 4 pessoas (08:00–19:00)',
  },
  {
    value: 'sala-4',
    label: 'Sala de reserva 4',
    shortLabel: 'Sala 4',
    bookingType: 'sala',
    resourceIds: ['sala-4'],
    helper: 'Sala ampla para squads e pitch · até 8 pessoas (08:00–19:00)',
  },
  {
    value: 'mentoria-artur',
    label: 'Mentoria Artur',
    shortLabel: 'Mentoria Artur',
    bookingType: 'mentoria',
    resourceIds: ['mentoria-artur'],
    helper: 'Prof. Artur Vilas Boas · Estratégia & GTM (Segundas, 13:30–16:30)',
  },
  {
    value: 'mentoria-gisele',
    label: 'Mentoria Gisele',
    shortLabel: 'Mentoria Gisele',
    bookingType: 'mentoria',
    resourceIds: ['mentoria-gisele'],
    helper: 'Prof. Gisele · Produto & P&D (Segundas, 13:30–16:30)',
  },
  {
    value: 'mentoria-ambos',
    label: 'Mentoria Artur+Gisele',
    shortLabel: 'Artur + Gisele',
    bookingType: 'mentoria',
    resourceIds: ['mentoria-artur', 'mentoria-gisele'],
    helper: 'Sessão conjunta com os dois professores (Segundas, 13:30–16:30)',
  },
];

interface HomeBookingSheetProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  bookings: Booking[];
  currentUser: UserProfile;
  onSubmitBooking: (input: CreateBookingInput) => Promise<void>;
  onOpenMyBookings: () => void;
}

function shiftDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getDayParts(isoDate: string, todayISO: string): { top: string; bottom: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday =
    isoDate === todayISO
      ? 'Hoje'
      : dt.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  return {
    top: weekday,
    bottom: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
  };
}

function getNowMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function HomeBookingSheet({
  selectedDate,
  onChangeDate,
  bookings,
  currentUser,
  onSubmitBooking,
  onOpenMyBookings,
}: HomeBookingSheetProps) {
  const today = getTodayISO();
  const [curtainOpen, setCurtainOpen] = useState(true);
  const [selectedChoiceValue, setSelectedChoiceValue] = useState<string>('sala-2');
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [justification, setJustification] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedChoice =
    RESERVATION_CHOICES.find((c) => c.value === selectedChoiceValue) ?? RESERVATION_CHOICES[0];
  const slots = getSlotsForType(selectedChoice.bookingType);
  const autoApprove = isAutoApprovedRole(currentUser.role);
  const nowMinutes = getNowMinutes();

  const quickDays = Array.from({ length: 10 }, (_, idx) => shiftDate(today, idx));

  const findSlotBooking = (slotTime: string): Booking | undefined => {
    const endTime = addMinutes(slotTime, 30);
    return bookings.find((b) =>
      hasTimeAndResourceConflict(b, {
        bookingDate: selectedDate,
        startTime: slotTime,
        endTime,
        resourceIds: selectedChoice.resourceIds,
      })
    );
  };

  const handleSelectChoice = (value: string) => {
    setSelectedChoiceValue(value);
    setSelectedSlots([]);
    setCurtainOpen(false);
    setError('');
  };

  const handleDateSelect = (nextDate: string) => {
    setSelectedSlots([]);
    onChangeDate(nextDate);
  };

  const handleToggleSlot = (slot: string) => {
    setError('');
    if (selectedChoice.bookingType !== 'sala') {
      setSelectedSlots((prev) => (prev[0] === slot ? [] : [slot]));
      return;
    }

    setSelectedSlots((prev) => {
      if (prev.includes(slot)) {
        return prev.filter((s) => s !== slot);
      }
      if (prev.length === 0) {
        return [slot];
      }
      if (prev.length === 1) {
        const first = prev[0];
        if (addMinutes(first, 30) === slot) return [first, slot];
        if (addMinutes(slot, 30) === first) return [slot, first];
        return [slot];
      }
      return [slot];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSlots.length === 0) {
      setError('Marque 1 bloco (30 min) ou 2 blocos seguidos (1h) antes de confirmar.');
      return;
    }
    if (selectedDate < today) {
      setError('Não é possível reservar em datas passadas.');
      return;
    }
    if (!autoApprove && justification.trim().length < 10) {
      setError('Informe a justificativa da reunião (mín. 10 caracteres).');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const duration: 30 | 60 =
        selectedChoice.bookingType === 'sala' && selectedSlots.length === 2 ? 60 : 30;
      await onSubmitBooking({
        bookingDate: selectedDate,
        startTime: selectedSlots[0],
        durationMinutes: duration,
        bookingType: selectedChoice.bookingType,
        resourceIds: selectedChoice.resourceIds,
        title,
        justification,
      });
      setSelectedSlots([]);
      setTitle('');
      setJustification('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao confirmar reserva.');
    } finally {
      setSubmitting(false);
    }
  };

  const justLen = justification.trim().length;

  return (
    <div className="mx-auto w-full max-w-xl space-y-3.5">
      {/* BLOCO 1: Cortina — Selecionar sua reserva */}
      <section className="overflow-hidden rounded-2xl border border-[#DDE5F4] bg-white shadow-sm dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <button
          type="button"
          onClick={() => setCurtainOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-3 bg-[#0A1A3F] px-4 py-3.5 text-left text-white dark:bg-[#112554]"
        >
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 shrink-0 text-[#6FA8FF]" />
            <div>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#6FA8FF]">
                Selecionar sua reserva
              </span>
              <span className="text-sm font-bold text-white">{selectedChoice.label}</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-[#6FA8FF]/20 px-2.5 py-1 text-[11px] font-semibold text-[#6FA8FF]">
            <span>{curtainOpen ? 'Fechar' : 'Trocar'}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                curtainOpen ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {curtainOpen && (
          <div className="bg-[#F5F7FB] p-2.5 dark:bg-[#061028]">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {RESERVATION_CHOICES.map((choice) => {
                const active = choice.value === selectedChoiceValue;
                return (
                  <button
                    key={choice.value}
                    type="button"
                    onClick={() => handleSelectChoice(choice.value)}
                    className={`flex flex-col rounded-xl border p-3 text-left transition active:scale-[0.99] ${
                      active
                        ? 'border-[#0A1A3F] bg-[#6FA8FF]/20 ring-1 ring-[#0A1A3F] dark:border-[#6FA8FF] dark:bg-[#6FA8FF]/20 dark:ring-[#6FA8FF]'
                        : 'border-[#DDE5F4] bg-white hover:border-[#6FA8FF] dark:border-[#1E356B] dark:bg-[#0A1A3F] dark:hover:border-[#6FA8FF]'
                    }`}
                  >
                    <span className="text-sm font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">
                      {choice.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* BLOCO 2: Scroll de Dias separado, enxuto e destacado */}
      <section className="rounded-2xl border border-[#6FA8FF]/50 bg-white px-3 py-2.5 shadow-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleDateSelect(shiftDate(selectedDate, -1))}
            className="shrink-0 rounded-xl border border-[#DDE5F4] p-2 text-[#475A80] hover:bg-[#F5F7FB] dark:border-[#1E356B] dark:text-[#9FB4DE] dark:hover:bg-[#112554]"
            aria-label="Dia anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pt-0.5 pb-2.5">
            {quickDays.map((dayIso) => {
              const active = dayIso === selectedDate;
              const { top, bottom } = getDayParts(dayIso, today);
              return (
                <button
                  key={dayIso}
                  type="button"
                  onClick={() => handleDateSelect(dayIso)}
                  className={`flex shrink-0 flex-col items-center rounded-xl px-3 py-1.5 text-center transition ${
                    active
                      ? 'bg-[#0A1A3F] text-white shadow-xs dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                      : 'bg-[#F5F7FB] text-[#0A1A3F] hover:bg-[#6FA8FF]/15 dark:bg-[#112554] dark:text-[#F4F7FF] dark:hover:bg-[#1E356B]'
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold capitalize ${
                      active
                        ? 'text-[#6FA8FF] dark:text-[#0A1A3F]/80'
                        : 'text-[#475A80] dark:text-[#9FB4DE]'
                    }`}
                  >
                    {top}
                  </span>
                  <span className="text-xs font-bold">{bottom}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleDateSelect(shiftDate(selectedDate, 1))}
            className="shrink-0 rounded-xl border border-[#DDE5F4] p-2 text-[#475A80] hover:bg-[#F5F7FB] dark:border-[#1E356B] dark:text-[#9FB4DE] dark:hover:bg-[#112554]"
            aria-label="Próximo dia"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <label
            title="Escolher outra data no calendário"
            className="shrink-0 cursor-pointer rounded-xl border border-[#6FA8FF]/50 bg-[#6FA8FF]/15 p-2 text-[#0A1A3F] hover:bg-[#6FA8FF]/25 dark:border-[#6FA8FF]/40 dark:bg-[#112554] dark:text-[#6FA8FF]"
          >
            <Calendar className="h-4 w-4" />
            <input
              type="date"
              min={today}
              value={selectedDate}
              onChange={(e) => handleDateSelect(e.target.value)}
              className="sr-only"
            />
          </label>
        </div>
      </section>

      {/* BLOCO 3: Sessões do dia para marcar o uso */}
      <section className="rounded-2xl border border-[#DDE5F4] bg-white p-4 shadow-sm dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <div className="flex items-center justify-between border-b border-[#EDF2FA] pb-2.5 dark:border-[#1E356B]">
          <div>
            <h2 className="text-sm font-bold text-[#0A1A3F] dark:text-[#F4F7FF]">
              Qual sessão no dia você quer marcar?
            </h2>
            <p className="text-[11px] text-[#475A80] dark:text-[#9FB4DE]">
              {selectedChoice.label} ·{' '}
              {selectedChoice.bookingType === 'sala'
                ? 'marque 1 bloco (30m) ou 2 seguidos (1h)'
                : 'blocos de 30 min'}
            </p>
          </div>
          <span className="rounded-full bg-[#F5F7FB] px-2.5 py-1 text-[11px] font-semibold text-[#0A1A3F] dark:bg-[#112554] dark:text-[#6FA8FF]">
            {getDayParts(selectedDate, today).top} · {getDayParts(selectedDate, today).bottom}
          </span>
        </div>

        {selectedChoice.bookingType === 'mentoria' && !isMonday(selectedDate) ? (
          <div className="mt-3 rounded-xl border border-[#FFAA8A] bg-[#FFF2EC] p-4 text-center dark:border-[#FFAA8A]/40 dark:bg-[#FFAA8A]/10">
            <p className="text-xs font-semibold text-[#5A210D] dark:text-[#FFAA8A]">
              Mentorias com Prof. Artur e Prof. Gisele acontecem apenas às segundas-feiras (13:30–16:30).
            </p>
            <button
              type="button"
              onClick={() => handleDateSelect(getNextMonday(selectedDate < today ? today : selectedDate))}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0A1A3F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#112554] dark:bg-[#6FA8FF] dark:text-[#0A1A3F]"
            >
              <Calendar className="h-3.5 w-3.5" />
              Ir para próxima segunda-feira
            </button>
          </div>
        ) : (
        <div className="mt-3 flex flex-col gap-2">
          {slots.map((slot) => {
            const existing = findSlotBooking(slot);
            const expired =
              selectedDate < today ||
              (selectedDate === today && toMinutes(addMinutes(slot, 30)) <= nowMinutes);
            const isMine = existing?.userId === currentUser.id;
            const isSelected = selectedSlots.includes(slot);
            const slotRange = `${slot} – ${addMinutes(slot, 30)}`;

            if (existing) {
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={isMine ? onOpenMyBookings : undefined}
                  disabled={!isMine}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                    isMine
                      ? 'border-[#6FA8FF] bg-[#6FA8FF]/15 text-[#0A1A3F] hover:bg-[#6FA8FF]/25 dark:border-[#6FA8FF]/60 dark:bg-[#6FA8FF]/15 dark:text-[#F4F7FF]'
                      : existing.status === 'pending'
                      ? 'cursor-not-allowed border-[#FFAA8A] bg-[#FFF2EC] text-[#5A210D] dark:border-[#FFAA8A]/40 dark:bg-[#FFAA8A]/10 dark:text-[#FFAA8A]'
                      : 'cursor-not-allowed border-[#DDE5F4] bg-[#F5F7FB] text-[#6B7CA0] opacity-75 dark:border-[#1E356B] dark:bg-[#061028] dark:text-[#7E95C7]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="shrink-0 font-mono text-xs font-bold tabular-nums">
                      {slotRange}
                    </span>
                    <span className="truncate text-xs font-medium opacity-85">
                      {existing.title}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      isMine
                        ? 'bg-[#0A1A3F] text-white dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                        : existing.status === 'pending'
                        ? 'bg-[#FFAA8A] text-[#0A1A3F]'
                        : 'bg-[#DDE5F4] text-[#475A80] dark:bg-[#1E356B] dark:text-[#9FB4DE]'
                    }`}
                  >
                    {isMine
                      ? 'Sua reserva'
                      : existing.status === 'pending'
                      ? 'Pendente'
                      : 'Ocupado'}
                  </span>
                </button>
              );
            }

            if (expired) {
              return (
                <div
                  key={slot}
                  className="flex w-full items-center justify-between rounded-xl border border-[#EDF2FA] bg-[#F8FAFD] px-3.5 py-2.5 text-[#9AA8C7] dark:border-[#142650] dark:bg-[#07132E] dark:text-[#475A80]"
                >
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {slotRange}
                  </span>
                  <span className="text-[11px] font-medium">Encerrado</span>
                </div>
              );
            }

            return (
              <button
                key={slot}
                type="button"
                onClick={() => handleToggleSlot(slot)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                  isSelected
                    ? 'border-[#0A1A3F] bg-[#0A1A3F] text-white shadow-sm dark:border-[#6FA8FF] dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                    : 'border-[#DDE5F4] bg-white text-[#0A1A3F] hover:border-[#6FA8FF] hover:bg-[#6FA8FF]/10 dark:border-[#1E356B] dark:bg-[#112554]/60 dark:text-[#F4F7FF] dark:hover:border-[#6FA8FF]'
                }`}
              >
                <span className="font-mono text-xs font-bold tabular-nums">
                  {slotRange}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isSelected
                      ? 'bg-white/20 text-white dark:bg-[#0A1A3F]/20 dark:text-[#0A1A3F]'
                      : 'bg-[#6FA8FF]/20 text-[#0A1A3F] dark:bg-[#6FA8FF]/20 dark:text-[#6FA8FF]'
                  }`}
                >
                  {isSelected ? 'Selecionado ✓' : 'Livre · Marcar'}
                </span>
              </button>
            );
          })}
        </div>
        )}

        {/* Formulário rápido ao marcar uma sessão */}
        {selectedSlots.length > 0 && (() => {
          const activeDuration =
            selectedChoice.bookingType === 'sala' && selectedSlots.length === 2 ? 60 : 30;
          const endTimeLabel = addMinutes(selectedSlots[0], activeDuration);

          return (
          <form
            onSubmit={handleSubmit}
            className="mt-4 space-y-3 rounded-xl border border-[#6FA8FF] bg-[#EDF4FF] p-4 dark:border-[#6FA8FF]/50 dark:bg-[#112554]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0A1A3F] dark:text-[#F4F7FF]">
                <Clock className="h-4 w-4 text-[#0A1A3F] dark:text-[#6FA8FF]" />
                <span>
                  {selectedChoice.label} · {selectedSlots[0]} – {endTimeLabel}{' '}
                  ({activeDuration === 60 ? '2 blocos · 1h' : '30 min'})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSlots([])}
                className="text-[11px] font-semibold text-[#475A80] hover:text-[#0A1A3F] dark:text-[#9FB4DE] dark:hover:text-white"
              >
                Limpar
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#0A1A3F] dark:text-[#F4F7FF]">
                Assunto / Título da Reunião
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  selectedChoice.bookingType === 'mentoria'
                    ? 'Ex: Validação de GTM e Pitch'
                    : 'Ex: Alinhamento de produto'
                }
                className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] focus:border-[#6FA8FF] focus:outline-none dark:border-[#1E356B] dark:bg-[#0A1A3F] dark:text-[#F4F7FF]"
              />
            </div>

            {!autoApprove && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-[#0A1A3F] dark:text-[#F4F7FF]">
                    Justificativa / Razão da Reunião <span className="text-[#D95D39] dark:text-[#FFAA8A]">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      justLen >= 10
                        ? 'text-[#0A1A3F] dark:text-[#6FA8FF]'
                        : 'text-[#6B7CA0] dark:text-[#9FB4DE]'
                    }`}
                  >
                    {justLen}/10 mín.
                  </span>
                </div>
                <textarea
                  required
                  minLength={10}
                  rows={2}
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Explique o motivo para aprovação do Daniel..."
                  className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] focus:border-[#6FA8FF] focus:outline-none dark:border-[#1E356B] dark:bg-[#0A1A3F] dark:text-[#F4F7FF]"
                />
              </div>
            )}

            <div
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-medium ${
                autoApprove
                  ? 'bg-[#6FA8FF]/20 text-[#0A1A3F] dark:bg-[#6FA8FF]/15 dark:text-[#6FA8FF]'
                  : 'bg-[#FFAA8A]/30 text-[#5A210D] dark:bg-[#FFAA8A]/15 dark:text-[#FFAA8A]'
              }`}
            >
              {autoApprove ? (
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {autoApprove
                  ? 'Founder Mode: confirmação imediata.'
                  : 'Vai para aprovação no Painel do Daniel.'}
              </span>
            </div>

            {error && (
              <div className="rounded-lg border border-[#FFAA8A] bg-[#FFF2EC] px-3 py-2 text-xs text-[#5A210D] dark:bg-[#3A1812] dark:text-[#FFAA8A]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0A1A3F] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#112554] disabled:opacity-50 dark:bg-[#6FA8FF] dark:text-[#0A1A3F] dark:hover:bg-[#8BB9FF]"
            >
              {submitting
                ? 'Salvando...'
                : autoApprove
                ? 'Confirmar Sessão'
                : 'Enviar para Aprovação'}
            </button>
          </form>
          );
        })()}
      </section>
    </div>
  );
}

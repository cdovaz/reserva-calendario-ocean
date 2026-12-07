import React, { useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, X } from 'lucide-react';
import {
  addMinutes,
  getNextMonday,
  getSlotsForType,
  getTodayISO,
  hasTimeAndResourceConflict,
  isAutoApprovedRole,
  isMonday,
} from '../lib/bookingRules';
import type { Booking, CreateBookingInput, Resource, ResourceType, UserProfile } from '../types/booking';

interface BookingOption {
  value: string;
  label: string;
  bookingType: ResourceType;
  resourceIds: string[];
  helper: string;
}

const BOOKING_OPTIONS: BookingOption[] = [
  {
    value: 'sala-2',
    label: 'Sala de reserva 2',
    bookingType: 'sala',
    resourceIds: ['sala-2'],
    helper: 'TV 55", quadro branco e mesa para até 6 pessoas (08:00–19:00)',
  },
  {
    value: 'sala-3',
    label: 'Sala de reserva 3',
    bookingType: 'sala',
    resourceIds: ['sala-3'],
    helper: 'Espaço reservado para calls e alinhamentos rápidos (08:00–19:00)',
  },
  {
    value: 'sala-4',
    label: 'Sala de reserva 4',
    bookingType: 'sala',
    resourceIds: ['sala-4'],
    helper: 'Sala ampla para reuniões de squad e pitch decks (08:00–19:00)',
  },
  {
    value: 'mentoria-artur',
    label: 'Mentoria Artur',
    bookingType: 'mentoria',
    resourceIds: ['mentoria-artur'],
    helper: 'Prof. Artur Vilas Boas — Estratégia, GTM, Pitch & Cap Table (Segundas, 13:30–16:30)',
  },
  {
    value: 'mentoria-gisele',
    label: 'Mentoria Gisele',
    bookingType: 'mentoria',
    resourceIds: ['mentoria-gisele'],
    helper: 'Prof. Gisele — Produto, Pesquisa & Desenvolvimento (Segundas, 13:30–16:30)',
  },
  {
    value: 'mentoria-ambos',
    label: 'Mentoria Artur+Gisele',
    bookingType: 'mentoria',
    resourceIds: ['mentoria-artur', 'mentoria-gisele'],
    helper: 'Mentoria conjunta com Prof. Artur & Prof. Gisele (Segundas, 13:30–16:30)',
  },
];

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (input: CreateBookingInput) => Promise<void>;
  initialDate: string;
  initialTime: string;
  initialType: ResourceType;
  initialResourceId: string;
  resources: Resource[];
  existingBookings: Booking[];
  currentUser: UserProfile;
}

export function BookingModal({
  isOpen,
  onClose,
  onSubmit,
  initialDate,
  initialTime,
  initialResourceId,
  existingBookings,
  currentUser,
}: BookingModalProps) {
  const today = getTodayISO();
  const initialOpt =
    BOOKING_OPTIONS.find((o) => o.value === initialResourceId) ?? BOOKING_OPTIONS[0];

  const [bookingDate, setBookingDate] = useState<string>(
    initialDate < today ? today : initialDate
  );
  const [selectedOptionValue, setSelectedOptionValue] = useState<string>(initialOpt.value);
  const [startTime, setStartTime] = useState<string>(
    getSlotsForType(initialOpt.bookingType).includes(initialTime)
      ? initialTime
      : getSlotsForType(initialOpt.bookingType)[0]
  );
  const [durationMinutes, setDurationMinutes] = useState<30 | 60>(30);
  const [title, setTitle] = useState('');
  const [justification, setJustification] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const selectedOption =
    BOOKING_OPTIONS.find((o) => o.value === selectedOptionValue) ?? BOOKING_OPTIONS[0];
  const autoApprove = isAutoApprovedRole(currentUser.role);
  const availableSlots = getSlotsForType(selectedOption.bookingType);

  const isOptionBusyAtSlot = (opt: BookingOption, slotTime: string): boolean => {
    const endTime = addMinutes(slotTime, 30);
    return existingBookings.some((b) =>
      hasTimeAndResourceConflict(b, {
        bookingDate,
        startTime: slotTime,
        endTime,
        resourceIds: opt.resourceIds,
      })
    );
  };

  const handleOptionChange = (nextValue: string) => {
    setSelectedOptionValue(nextValue);
    const nextOpt = BOOKING_OPTIONS.find((o) => o.value === nextValue) ?? BOOKING_OPTIONS[0];
    const nextSlots = getSlotsForType(nextOpt.bookingType);
    if (!nextSlots.includes(startTime)) {
      const firstFree = nextSlots.find((s) => !isOptionBusyAtSlot(nextOpt, s));
      setStartTime(firstFree ?? nextSlots[0]);
    }
    setError('');
  };

  const invalidMentoriaDay = selectedOption.bookingType === 'mentoria' && !isMonday(bookingDate);
  const currentSlotBusy = isOptionBusyAtSlot(selectedOption, startTime);
  const canBookOneHour =
    selectedOption.bookingType === 'sala' &&
    addMinutes(startTime, 60) <= '19:00' &&
    !isOptionBusyAtSlot(selectedOption, addMinutes(startTime, 30));
  const activeDuration = canBookOneHour ? durationMinutes : 30;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (bookingDate < today) {
      setError('Não é possível criar reservas em datas passadas.');
      return;
    }
    if (currentSlotBusy) {
      setError('Este horário já está ocupado para a reserva selecionada. Escolha outro bloco.');
      return;
    }
    if (!autoApprove && justification.trim().length < 10) {
      setError('A justificativa precisa ter pelo menos 10 caracteres.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        bookingDate,
        startTime,
        durationMinutes: selectedOption.bookingType === 'sala' ? activeDuration : 30,
        bookingType: selectedOption.bookingType,
        resourceIds: selectedOption.resourceIds,
        title,
        justification,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao solicitar reserva.');
    } finally {
      setSubmitting(false);
    }
  };

  const justLen = justification.trim().length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#061028]/70 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#DDE5F4] bg-white shadow-2xl dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EDF2FA] bg-white px-5 py-4 dark:border-[#1E356B] dark:bg-[#0A1A3F] sm:px-6">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">
              Nova Reserva — Bloco de 30 min
            </h2>
            <p className="text-xs text-[#475A80] dark:text-[#9FB4DE]">
              Escolha sua sala ou mentoria, data e bloco de horário
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#475A80] hover:bg-[#F5F7FB] dark:text-[#9FB4DE] dark:hover:bg-[#112554]"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          {/* Campo Selecionar sua reserva */}
          <div>
            <label
              htmlFor="select-reserva"
              className="mb-1.5 block text-xs font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]"
            >
              Selecionar sua reserva
            </label>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-[#0A1A3F] dark:text-[#6FA8FF]" />
              <select
                id="select-reserva"
                value={selectedOptionValue}
                onChange={(e) => handleOptionChange(e.target.value)}
                className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2.5 text-sm font-medium text-[#0A1A3F] focus:border-[#6FA8FF] focus:outline-none dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
              >
                {BOOKING_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Data e Horário lado a lado */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0A1A3F] dark:text-[#F4F7FF]">
                Data da Reserva
              </label>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0 text-[#475A80] dark:text-[#6FA8FF]" />
                <input
                  type="date"
                  min={today}
                  required
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] focus:border-[#6FA8FF] focus:outline-none dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0A1A3F] dark:text-[#F4F7FF]">
                Bloco (30 min)
              </label>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-[#475A80] dark:text-[#6FA8FF]" />
                <select
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] focus:border-[#6FA8FF] focus:outline-none dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
                >
                  {availableSlots.map((slot) => {
                    const busy = isOptionBusyAtSlot(selectedOption, slot);
                    return (
                      <option key={slot} value={slot} disabled={busy}>
                        {slot} – {addMinutes(slot, 30)} {busy ? '(Ocupado)' : '(Livre)'}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>
          </div>

          {invalidMentoriaDay && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FFAA8A] bg-[#FFF2EC] px-3 py-2 text-xs text-[#5A210D] dark:bg-[#FFAA8A]/10 dark:text-[#FFAA8A]">
              <span>Mentorias ocorrem apenas às segundas-feiras (13:30–16:30).</span>
              <button
                type="button"
                onClick={() => setBookingDate(getNextMonday(bookingDate < today ? today : bookingDate))}
                className="font-semibold text-[#0A1A3F] underline dark:text-[#6FA8FF]"
              >
                Ir para próxima segunda
              </button>
            </div>
          )}

          {currentSlotBusy && !invalidMentoriaDay && (
            <div className="rounded-lg border border-[#FFAA8A] bg-[#FFF2EC] px-3 py-2 text-xs text-[#5A210D] dark:bg-[#FFAA8A]/10 dark:text-[#FFAA8A]">
              Este bloco de horário já está ocupado para <strong>{selectedOption.label}</strong>. Selecione outro horário livre acima.
            </div>
          )}

          {selectedOption.bookingType === 'sala' && !currentSlotBusy && (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#0A1A3F] dark:text-[#F4F7FF]">
                Duração da reserva
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDurationMinutes(30)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    activeDuration === 30
                      ? 'border-[#0A1A3F] bg-[#0A1A3F] text-white dark:border-[#6FA8FF] dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                      : 'border-[#DDE5F4] bg-white text-[#0A1A3F] hover:border-[#6FA8FF] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]'
                  }`}
                >
                  30 minutos
                </button>
                <button
                  type="button"
                  disabled={!canBookOneHour}
                  onClick={() => setDurationMinutes(60)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    !canBookOneHour
                      ? 'cursor-not-allowed border-[#EDF2FA] bg-[#F5F7FB] text-[#9AA8C7] dark:border-[#142650] dark:bg-[#07132E] dark:text-[#475A80]'
                      : activeDuration === 60
                      ? 'border-[#0A1A3F] bg-[#0A1A3F] text-white dark:border-[#6FA8FF] dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                      : 'border-[#DDE5F4] bg-white text-[#0A1A3F] hover:border-[#6FA8FF] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]'
                  }`}
                >
                  {canBookOneHour ? '1 hora (60 min)' : '1 hora (indisponível)'}
                </button>
              </div>
            </div>
          )}

          {/* Título */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#0A1A3F] dark:text-[#F4F7FF]">
              Assunto / Título da Reunião
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                selectedOption.bookingType === 'mentoria'
                  ? 'Ex: Revisão de GTM e estratégia de piloto'
                  : 'Ex: Alinhamento semanal de produto'
              }
              className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] focus:border-[#6FA8FF] focus:outline-none dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
            />
          </div>

          {/* Justificativa obrigatória para residente / mentorado */}
          {!autoApprove && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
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
                rows={3}
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                placeholder="Explique brevemente o objetivo da reserva para aprovação do Daniel..."
                className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] focus:border-[#6FA8FF] focus:outline-none dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
              />
            </div>
          )}

          {/* Regra de aprovação */}
          <div
            className={`flex items-start gap-2.5 rounded-xl p-3 text-xs ${
              autoApprove
                ? 'border border-[#6FA8FF] bg-[#EDF4FF] text-[#0A1A3F] dark:border-[#6FA8FF]/40 dark:bg-[#6FA8FF]/15 dark:text-[#6FA8FF]'
                : 'border border-[#FFAA8A] bg-[#FFF2EC] text-[#5A210D] dark:border-[#FFAA8A]/40 dark:bg-[#FFAA8A]/10 dark:text-[#FFAA8A]'
            }`}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              {autoApprove ? (
                <span>
                  <strong>Founder Mode:</strong> confirmação imediata.
                </span>
              ) : (
                <span>
                  <strong>Aprovação necessária:</strong> Sua solicitação ficará pendente no painel do Daniel até ser aprovada.
                </span>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-[#FFAA8A] bg-[#FFF2EC] px-3 py-2 text-xs text-[#5A210D] dark:bg-[#3A1812] dark:text-[#FFAA8A]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#DDE5F4] px-4 py-2 text-sm font-medium text-[#475A80] hover:bg-[#F5F7FB] dark:border-[#1E356B] dark:text-[#9FB4DE] dark:hover:bg-[#112554]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || currentSlotBusy || invalidMentoriaDay}
              className="rounded-lg bg-[#0A1A3F] px-4 py-2 text-sm font-medium text-white hover:bg-[#112554] disabled:opacity-50 dark:bg-[#6FA8FF] dark:text-[#0A1A3F]"
            >
              {submitting
                ? 'Salvando...'
                : autoApprove
                ? 'Confirmar Reserva'
                : 'Enviar para Aprovação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

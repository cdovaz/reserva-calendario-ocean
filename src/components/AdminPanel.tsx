import { useState } from 'react';
import { AlertTriangle, Check, Clock, ShieldCheck, X } from 'lucide-react';
import { formatRoleLabel, getResourceNames, hasTimeAndResourceConflict } from '../lib/bookingRules';
import type { Booking } from '../types/booking';

interface AdminPanelProps {
  bookings: Booking[];
  onApprove: (bookingId: string) => Promise<void>;
  onReject: (bookingId: string, reason: string) => Promise<void>;
}

const QUICK_REJECTION_REASONS = [
  'Evento institucional no Ocean',
  'Conflito de agenda',
  'Justificativa insuficiente',
];

export function AdminPanel({ bookings, onApprove, onReject }: AdminPanelProps) {
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const pendingBookings = bookings
    .filter((b) => b.status === 'pending')
    .sort((a, b) => `${a.bookingDate} ${a.startTime}`.localeCompare(`${b.bookingDate} ${b.startTime}`));

  const reviewedBookings = bookings
    .filter((b) => b.status === 'approved' || b.status === 'rejected')
    .sort((a, b) => (b.reviewedAt ?? b.createdAt).localeCompare(a.reviewedAt ?? a.createdAt))
    .slice(0, 10);

  const hasConflictWithAnother = (target: Booking): boolean => {
    return bookings.some(
      (other) =>
        other.id !== target.id &&
        hasTimeAndResourceConflict(other, {
          bookingDate: target.bookingDate,
          startTime: target.startTime,
          endTime: target.endTime,
          resourceIds: target.resourceIds,
        })
    );
  };

  const handleApprove = async (id: string) => {
    setError('');
    setBusyId(id);
    try {
      await onApprove(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao aprovar.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (id: string) => {
    if (rejectReason.trim().length < 5) {
      setError('Informe um motivo com pelo menos 5 caracteres.');
      return;
    }
    setError('');
    setBusyId(id);
    try {
      await onReject(id, rejectReason);
      setRejectingId(null);
      setRejectReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao recusar.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#DDE5F4] bg-white p-5 shadow-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <div className="flex items-center justify-between gap-4 border-b border-[#EDF2FA] pb-4 dark:border-[#1E356B]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6FA8FF]/20 text-[#0A1A3F] dark:bg-[#112554] dark:text-[#6FA8FF]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">
                Painel de Aprovação — Daniel
              </h2>
              <p className="text-xs text-[#475A80] dark:text-[#9FB4DE]">
                Solicitações de Residentes e Mentorados aguardando validação da justificativa.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#FFAA8A] px-3 py-1 text-xs font-semibold text-[#0A1A3F]">
            {pendingBookings.length} pendente{pendingBookings.length === 1 ? '' : 's'}
          </span>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-[#FFAA8A] bg-[#FFF2EC] px-3 py-2 text-xs text-[#5A210D] dark:bg-[#3A1812] dark:text-[#FFAA8A]">
            {error}
          </div>
        )}

        {pendingBookings.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#475A80] dark:text-[#9FB4DE]">
            Nenhuma solicitação pendente no momento. Tudo em dia!
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {pendingBookings.map((b) => {
              const conflict = hasConflictWithAnother(b);
              return (
                <div
                  key={b.id}
                  className="rounded-xl border border-[#DDE5F4] bg-[#F5F7FB] p-4 transition hover:border-[#6FA8FF] dark:border-[#1E356B] dark:bg-[#112554]/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">{b.title}</span>
                        <span className="rounded-full bg-[#DDE5F4] px-2 py-0.5 text-[11px] font-medium text-[#0A1A3F] dark:bg-[#1E356B] dark:text-[#9FB4DE]">
                          {formatRoleLabel(b.userRole)}
                        </span>
                        <span className="rounded-full bg-[#6FA8FF]/25 px-2 py-0.5 text-[11px] font-medium text-[#0A1A3F] dark:text-[#6FA8FF]">
                          {getResourceNames(b.resourceIds)}
                        </span>
                        {conflict && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFAA8A] px-2 py-0.5 text-[11px] font-semibold text-[#0A1A3F]">
                            <AlertTriangle className="h-3 w-3" />
                            Conflito de horário detectado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#475A80] dark:text-[#9FB4DE]">
                        <strong className="text-[#0A1A3F] dark:text-[#F4F7FF]">{b.userName}</strong>
                        {b.userStartup ? ` (${b.userStartup})` : ''} · {b.bookingDate} das{' '}
                        <strong className="text-[#0A1A3F] dark:text-[#F4F7FF]">
                          {b.startTime} às {b.endTime}
                        </strong>
                      </p>
                      <div className="mt-2 rounded-lg border border-[#FFAA8A] bg-white px-3 py-2 text-xs text-[#0A1A3F] dark:border-[#FFAA8A]/40 dark:bg-[#0A1A3F] dark:text-[#F4F7FF]">
                        <span className="font-semibold text-[#5A210D] dark:text-[#FFAA8A]">Justificativa: </span>
                        {b.justification}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => handleApprove(b.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A1A3F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#112554] disabled:opacity-50 dark:bg-[#6FA8FF] dark:text-[#0A1A3F]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Aprovar
                      </button>
                      <button
                        type="button"
                        disabled={busyId === b.id}
                        onClick={() => {
                          setRejectingId(rejectingId === b.id ? null : b.id);
                          setRejectReason('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFAA8A] bg-white px-3 py-2 text-xs font-semibold text-[#5A210D] hover:bg-[#FFF2EC] disabled:opacity-50 dark:bg-[#0A1A3F] dark:text-[#FFAA8A]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Recusar
                      </button>
                    </div>
                  </div>

                  {rejectingId === b.id && (
                    <div className="mt-3 space-y-2 border-t border-[#DDE5F4] pt-3 dark:border-[#1E356B]">
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REJECTION_REASONS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => setRejectReason(chip)}
                            className="rounded-full border border-[#DDE5F4] bg-white px-2.5 py-1 text-[11px] text-[#475A80] hover:border-[#FFAA8A] hover:text-[#0A1A3F] dark:border-[#1E356B] dark:bg-[#0A1A3F] dark:text-[#9FB4DE]"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Motivo da recusa (mín. 5 caracteres)..."
                          className="flex-1 rounded-lg border border-[#DDE5F4] bg-white px-3 py-1.5 text-xs text-[#0A1A3F] focus:border-[#FFAA8A] focus:outline-none dark:border-[#1E356B] dark:bg-[#0A1A3F] dark:text-[#F4F7FF]"
                        />
                        <button
                          type="button"
                          disabled={busyId === b.id || rejectReason.trim().length < 5}
                          onClick={() => handleConfirmReject(b.id)}
                          className="rounded-lg bg-[#FFAA8A] px-3 py-1.5 text-xs font-semibold text-[#0A1A3F] hover:brightness-95 disabled:opacity-50"
                        >
                          Confirmar Recusa
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Histórico Recente */}
      <div className="rounded-2xl border border-[#DDE5F4] bg-white p-5 shadow-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">
          <Clock className="h-4 w-4 text-[#6FA8FF]" />
          Decisões e Reservas Recentes
        </div>
        <div className="divide-y divide-[#EDF2FA] text-xs dark:divide-[#1E356B]">
          {reviewedBookings.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-medium text-[#0A1A3F] dark:text-[#F4F7FF]">{b.title}</span>{' '}
                <span className="text-[#475A80] dark:text-[#9FB4DE]">
                  — {b.userName} ({getResourceNames(b.resourceIds)}, {b.bookingDate} {b.startTime})
                </span>
                {b.status === 'rejected' && b.rejectionReason && (
                  <p className="mt-0.5 text-[11px] text-[#D95D39] dark:text-[#FFAA8A]">
                    Motivo: {b.rejectionReason}
                  </p>
                )}
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  b.status === 'approved'
                    ? 'bg-[#6FA8FF]/25 text-[#0A1A3F] dark:text-[#6FA8FF]'
                    : 'bg-[#FFAA8A]/30 text-[#5A210D] dark:bg-[#FFAA8A]/20 dark:text-[#FFAA8A]'
                }`}
              >
                {b.status === 'approved' ? 'Aprovada' : 'Recusada'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

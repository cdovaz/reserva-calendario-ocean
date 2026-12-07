import { useState } from 'react';
import { Calendar, Trash2 } from 'lucide-react';
import { getResourceNames, getTodayISO } from '../lib/bookingRules';
import type { Booking, UserProfile } from '../types/booking';

interface MyBookingsProps {
  bookings: Booking[];
  currentUser: UserProfile;
  onCancel: (bookingId: string) => Promise<void>;
}

const STATUS_STYLE: Record<Booking['status'], { label: string; cls: string }> = {
  approved: {
    label: 'Confirmada',
    cls: 'bg-[#6FA8FF]/25 text-[#0A1A3F] dark:bg-[#6FA8FF]/20 dark:text-[#6FA8FF]',
  },
  pending: {
    label: 'Aguardando Daniel',
    cls: 'bg-[#FFAA8A]/40 text-[#5A210D] dark:bg-[#FFAA8A]/20 dark:text-[#FFAA8A]',
  },
  rejected: {
    label: 'Recusada',
    cls: 'bg-[#FFAA8A] text-[#0A1A3F]',
  },
  cancelled: {
    label: 'Cancelada',
    cls: 'bg-[#EDF2FA] text-[#6B7CA0] dark:bg-[#112554] dark:text-[#7E95C7]',
  },
};

export function MyBookings({ bookings, currentUser, onCancel }: MyBookingsProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const today = getTodayISO();
  const mine = bookings.filter((b) => b.userId === currentUser.id);

  const upcoming = mine
    .filter((b) => (b.status === 'approved' || b.status === 'pending') && b.bookingDate >= today)
    .sort((a, b) => `${a.bookingDate} ${a.startTime}`.localeCompare(`${b.bookingDate} ${b.startTime}`));

  const history = mine
    .filter((b) => !(b.status === 'approved' || b.status === 'pending') || b.bookingDate < today)
    .sort((a, b) => `${b.bookingDate} ${b.startTime}`.localeCompare(`${a.bookingDate} ${a.startTime}`));

  const handleCancelClick = async (id: string) => {
    if (confirmingId !== id) {
      setConfirmingId(id);
      return;
    }
    setCancellingId(id);
    try {
      await onCancel(id);
      setConfirmingId(null);
    } finally {
      setCancellingId(null);
    }
  };

  const renderBookingCard = (b: Booking) => {
    const st = STATUS_STYLE[b.status];
    const canCancel = (b.status === 'approved' || b.status === 'pending') && b.bookingDate >= today;

    return (
      <div
        key={b.id}
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DDE5F4] bg-[#F5F7FB]/50 p-4 dark:border-[#1E356B] dark:bg-[#112554]/50"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">{b.title}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.cls}`}>
              {st.label}
            </span>
          </div>
          <p className="text-xs text-[#475A80] dark:text-[#9FB4DE]">
            {getResourceNames(b.resourceIds)} · {b.bookingDate} das{' '}
            <strong className="text-[#0A1A3F] dark:text-[#F4F7FF]">
              {b.startTime} às {b.endTime}
            </strong>
          </p>
          {b.justification && (
            <p className="text-xs text-[#475A80] dark:text-[#9FB4DE]">Justificativa: {b.justification}</p>
          )}
          {b.status === 'rejected' && b.rejectionReason && (
            <p className="text-xs font-medium text-[#D95D39] dark:text-[#FFAA8A]">
              Motivo da recusa: {b.rejectionReason}
            </p>
          )}
        </div>

        {canCancel && (
          <div className="flex items-center gap-2">
            {confirmingId === b.id && (
              <button
                type="button"
                onClick={() => setConfirmingId(null)}
                className="rounded-lg border border-[#DDE5F4] px-2.5 py-1.5 text-xs text-[#475A80] hover:bg-white dark:border-[#1E356B] dark:text-[#9FB4DE]"
              >
                Manter
              </button>
            )}
            <button
              type="button"
              disabled={cancellingId === b.id}
              onClick={() => handleCancelClick(b.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                confirmingId === b.id
                  ? 'border-[#FFAA8A] bg-[#FFAA8A] text-[#0A1A3F] hover:brightness-95'
                  : 'border-[#DDE5F4] text-[#475A80] hover:border-[#FFAA8A] hover:bg-[#FFF2EC] hover:text-[#5A210D] dark:border-[#1E356B] dark:text-[#9FB4DE] dark:hover:bg-[#FFAA8A]/15 dark:hover:text-[#FFAA8A]'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {cancellingId === b.id
                ? 'Cancelando...'
                : confirmingId === b.id
                ? 'Confirmar cancelamento?'
                : 'Cancelar'}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#DDE5F4] bg-white p-5 shadow-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <div className="mb-4 flex items-center gap-2 border-b border-[#EDF2FA] pb-3 dark:border-[#1E356B]">
          <Calendar className="h-5 w-5 text-[#0A1A3F] dark:text-[#6FA8FF]" />
          <div>
            <h2 className="text-base font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">Próximas Reservas</h2>
            <p className="text-xs text-[#475A80] dark:text-[#9FB4DE]">
              Acompanhe aprovações, justificativas e cancelamentos das suas solicitações.
            </p>
          </div>
        </div>

        {upcoming.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#475A80] dark:text-[#9FB4DE]">
            Você não possui reservas futuras agendadas.
          </p>
        ) : (
          <div className="space-y-3">{upcoming.map(renderBookingCard)}</div>
        )}
      </div>

      {history.length > 0 && (
        <div className="rounded-2xl border border-[#DDE5F4] bg-white p-5 shadow-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]">
          <h3 className="mb-3 text-sm font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">Histórico</h3>
          <div className="space-y-3">{history.map(renderBookingCard)}</div>
        </div>
      )}
    </div>
  );
}

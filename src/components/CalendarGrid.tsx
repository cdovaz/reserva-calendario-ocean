import { Plus } from 'lucide-react';
import { addMinutes, getSlotsForType, getTodayISO, isMonday, toMinutes } from '../lib/bookingRules';
import type { Booking, Resource, ResourceType, UserProfile } from '../types/booking';

interface CalendarGridProps {
  date: string;
  mode: ResourceType;
  resources: Resource[];
  bookings: Booking[];
  currentUser: UserProfile;
  onSelectEmptySlot: (time: string, resourceId: string, type: ResourceType) => void;
  onOpenMyBookings: () => void;
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function CalendarGrid({
  date,
  mode,
  resources,
  bookings,
  currentUser,
  onSelectEmptySlot,
  onOpenMyBookings,
}: CalendarGridProps) {
  const slots = getSlotsForType(mode);
  const cols = resources.filter((r) => r.type === mode);
  const today = getTodayISO();
  const isPastDate = date < today;
  const nowMinutes = toMinutes(getCurrentTimeHHMM());

  if (mode === 'mentoria' && !isMonday(date)) {
    return (
      <div className="rounded-2xl border border-[#FFAA8A] bg-[#FFF2EC] p-8 text-center dark:border-[#FFAA8A]/40 dark:bg-[#0A1A3F]">
        <p className="text-sm font-semibold text-[#5A210D] dark:text-[#FFAA8A]">
          Mentorias com Prof. Artur Vilas Boas e Prof. Gisele acontecem apenas às segundas-feiras (13:30–16:30).
        </p>
        <p className="mt-1 text-xs text-[#7B351D] dark:text-[#9FB4DE]">
          Selecione uma segunda-feira no calendário acima para visualizar ou reservar mentorias.
        </p>
      </div>
    );
  }

  const findBookingForCell = (time: string, resourceId: string): Booking | undefined => {
    const cellMin = toMinutes(time);
    return bookings.find(
      (b) =>
        b.bookingDate === date &&
        (b.status === 'approved' || b.status === 'pending') &&
        toMinutes(b.startTime) <= cellMin &&
        toMinutes(b.endTime) > cellMin &&
        b.resourceIds.includes(resourceId)
    );
  };

  return (
    <div className="overflow-x-auto rounded-2xl border border-[#DDE5F4] bg-white shadow-xs dark:border-[#1E356B] dark:bg-[#0A1A3F]">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead>
          <tr className="border-b border-[#DDE5F4] bg-[#F5F7FB] dark:border-[#1E356B] dark:bg-[#112554]">
            <th className="sticky left-0 z-10 w-32 bg-[#F5F7FB] px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475A80] shadow-[1px_0_0_0_rgb(221,229,244)] dark:bg-[#112554] dark:text-[#6FA8FF] dark:shadow-[1px_0_0_0_rgb(30,53,107)]">
              Horário (30m)
            </th>
            {cols.map((res) => (
              <th key={res.id} className="px-4 py-3 text-sm font-semibold text-[#0A1A3F] dark:text-[#F4F7FF]">
                <div>{res.name}</div>
                <div className="text-xs font-normal text-[#475A80] dark:text-[#9FB4DE]">{res.description}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EDF2FA] dark:divide-[#1E356B]">
          {slots.map((slot) => {
            const slotExpired =
              isPastDate || (date === today && toMinutes(addMinutes(slot, 30)) <= nowMinutes);

            return (
              <tr key={slot} className="hover:bg-[#F5F7FB]/50 dark:hover:bg-[#112554]/40">
                <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-4 py-2.5 text-xs font-medium text-[#475A80] shadow-[1px_0_0_0_rgb(237,242,250)] dark:bg-[#0A1A3F] dark:text-[#9FB4DE] dark:shadow-[1px_0_0_0_rgb(30,53,107)]">
                  {slot} – {addMinutes(slot, 30)}
                </td>
                {cols.map((res) => {
                  const booking = findBookingForCell(slot, res.id);
                  if (!booking) {
                    if (slotExpired) {
                      return (
                        <td key={res.id} className="p-1.5">
                          <div className="flex w-full items-center justify-center rounded-xl border border-[#EDF2FA] bg-[#F8FAFD] py-2.5 text-[11px] font-medium text-[#9AA8C7] dark:border-[#142650] dark:bg-[#07132E] dark:text-[#475A80]">
                            Encerrado
                          </div>
                        </td>
                      );
                    }

                    return (
                      <td key={res.id} className="p-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectEmptySlot(slot, res.id, mode)}
                          className="group flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#DDE5F4] py-2.5 text-xs font-medium text-[#475A80] transition hover:border-[#6FA8FF] hover:bg-[#6FA8FF]/10 hover:text-[#0A1A3F] dark:border-[#1E356B] dark:text-[#9FB4DE] dark:hover:border-[#6FA8FF] dark:hover:text-[#6FA8FF]"
                        >
                          <Plus className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                          <span>Disponível</span>
                        </button>
                      </td>
                    );
                  }

                  const isPending = booking.status === 'pending';
                  const isMine = booking.userId === currentUser.id;
                  const isJointMentoria =
                    booking.bookingType === 'mentoria' && booking.resourceIds.length > 1;

                  const CardTag = isMine ? 'button' : 'div';

                  return (
                    <td key={res.id} className="p-1.5">
                      <CardTag
                        {...(isMine ? { type: 'button', onClick: onOpenMyBookings } : {})}
                        className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                          isPending
                            ? 'border-[#FFAA8A] bg-[#FFF2EC] text-[#5A210D] dark:border-[#FFAA8A]/50 dark:bg-[#FFAA8A]/15 dark:text-[#FFAA8A]'
                            : 'border-[#6FA8FF] bg-[#EDF4FF] text-[#0A1A3F] dark:border-[#6FA8FF]/50 dark:bg-[#6FA8FF]/15 dark:text-[#F4F7FF]'
                        } ${isMine ? 'ring-2 ring-[#0A1A3F]/50 dark:ring-[#6FA8FF] hover:brightness-95 cursor-pointer' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold">{booking.title}</span>
                          <div className="flex shrink-0 items-center gap-1">
                            {isMine && (
                              <span className="rounded-full bg-[#0A1A3F] px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-[#6FA8FF] dark:text-[#0A1A3F]">
                                Sua
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isPending
                                  ? 'bg-[#FFAA8A] text-[#0A1A3F]'
                                  : 'bg-[#6FA8FF]/30 text-[#0A1A3F] dark:bg-[#6FA8FF]/25 dark:text-[#6FA8FF]'
                              }`}
                            >
                              {isPending ? 'Pendente' : 'Confirmado'}
                            </span>
                          </div>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[11px] opacity-80">
                          <span className="truncate">
                            {booking.userName}
                            {booking.userStartup ? ` · ${booking.userStartup}` : ''}
                          </span>
                          {isJointMentoria && (
                            <span className="ml-1 shrink-0 rounded bg-white/70 px-1.5 py-0.2 font-medium dark:bg-[#0A1A3F]/60">
                              Artur + Gisele
                            </span>
                          )}
                        </div>
                      </CardTag>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

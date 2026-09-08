import { formatDateTime } from "@/lib/format";
import { STATUS_COLOR, STATUS_LABEL } from "@/lib/status";
import type { OrderStatus, OrderStatusHistory } from "@/lib/types";

function TimelineDot({ status, isLast }: { status: OrderStatus; isLast: boolean }) {
  const cancelled = status === "cancelled";
  const color = cancelled
    ? "bg-rose-500"
    : status === "received"
      ? "bg-sky-500"
      : status === "cleaning"
        ? "bg-blue-500"
        : status === "ready"
          ? "bg-emerald-500"
          : "bg-slate-400";
  return (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-4 border-white bg-slate-100 shadow-sm">
      <span className={`h-3 w-3 rounded-full ${color}`} />
      {!isLast && (
        <span className="absolute left-1/2 top-9 h-[calc(100%+0px)] w-px -translate-x-1/2 bg-slate-200" />
      )}
    </span>
  );
}

/**
 * Chronological order status timeline (Received → Cleaning → Ready →
 * Delivered), with the timestamp of every recorded change. Used on the customer
 * account order detail page and the admin order detail page.
 */
export function StatusTimeline({
  status,
  history,
}: {
  status: OrderStatus;
  history: OrderStatusHistory[];
}) {
  const events = history.length > 0 ? history : [];
  const last = events.length ? events[events.length - 1].status : status;

  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Current status
        </p>
        <span className={`chip ${STATUS_COLOR[status]}`}>{STATUS_LABEL[status]}</span>
      </div>

      {events.length === 0 ? (
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
          Status history will appear here as your order moves through the shop.
        </p>
      ) : (
        <ol className="mt-5 space-y-5">
          {events.map((ev, i) => {
            const isLast = i === events.length - 1;
            return (
              <li key={ev.id} className="relative flex items-start gap-4">
                <TimelineDot status={ev.status} isLast={isLast} />
                <div className="pt-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {STATUS_LABEL[ev.status]}
                    {ev.status === "cancelled" && (
                      <span className="ml-2 text-xs font-medium text-rose-600">
                        Cancelled
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">{formatDateTime(ev.created_at)}</p>
                  {ev.note && (
                    <p className="mt-1 text-sm text-slate-600">&ldquo;{ev.note}&rdquo;</p>
                  )}
                </div>
              </li>
            );
          })}
          {last !== status && (
            <li className="relative flex items-start gap-4">
              <TimelineDot status={status} isLast />
              <div className="pt-1">
                <p className="text-sm font-semibold text-slate-900">
                  {STATUS_LABEL[status]}
                </p>
                <p className="text-xs text-slate-500">Pending confirmation</p>
              </div>
            </li>
          )}
        </ol>
      )}
    </div>
  );
}

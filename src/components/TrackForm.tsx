"use client";

import { useState, type FormEvent } from "react";
import { formatDate, formatMoney, prettyPhone } from "@/lib/format";
import { trackOrderAction, type TrackingResult } from "@/lib/actions/booking";
import { StatusTimeline } from "@/components/StatusTimeline";

export function TrackForm({ configured = true }: { configured?: boolean }) {
  const [order_no, setOrderNo] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TrackingResult | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setResult(await trackOrderAction({ order_no, phone }));
    setBusy(false);
  }

  return (
    <div className="space-y-8">
      {!configured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Order tracking needs the database. Add your Supabase keys to .env.local
          (see the README), then reload.
        </div>
      )}
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="order_no" className="field-label">
              Order number
            </label>
            <input
              id="order_no"
              className="field"
              required
              placeholder="e.g. SNT-2026-0001"
              value={order_no}
              onChange={(e) => setOrderNo(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="phone" className="field-label">
              Phone number used on the order
            </label>
            <input
              id="phone"
              className="field"
              required
              type="tel"
              placeholder="(555) 014-7886"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Checking…" : "Track order"}
        </button>
      </form>

      {result && !result.ok && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {result.error}
        </div>
      )}

      {result?.ok && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">Order</p>
              <p className="text-2xl font-extrabold tracking-tight text-slate-900">
                {result.order.order_no}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                For {result.order.customer.full_name} · {prettyPhone(result.order.customer.phone)}
              </p>
            </div>
            <div className="text-right text-sm text-slate-600">
              <p>
                <span className="text-slate-400">Pickup:</span>{" "}
                {formatDate(result.order.pickup_date)}
              </p>
              <p>{result.order.pickup_time_window}</p>
            </div>
          </div>

          {result.order.items.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Garments
              </p>
              <ul className="mt-2 divide-y divide-slate-100">
                {result.order.items.map((it) => (
                  <li
                    key={it.id}
                    className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
                  >
                    <span className="text-slate-800">
                      <span className="font-semibold">{it.quantity}×</span>{" "}
                      {it.garment_label}
                      {it.service_name && (
                        <span className="text-slate-500"> · {it.service_name}</span>
                      )}
                    </span>
                    <span className="font-medium text-slate-700">
                      {formatMoney(Number(it.unit_price) * it.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 border-t border-slate-100 pt-6">
            <StatusTimeline
              status={result.order.status}
              history={result.order.history}
            />
          </div>
        </div>
      )}
    </div>
  );
}

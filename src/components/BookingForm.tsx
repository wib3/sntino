"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { formatMoney, todayISO } from "@/lib/format";
import { site } from "@/lib/site";
import { createOrderAction, type BookingResult } from "@/lib/actions/booking";
import type { PublicService } from "@/lib/queries";

interface Row {
  key: number;
  garment_label: string;
  service_id: string;
  quantity: number;
}

/** Saved profile passed down by the server when the customer is signed in. */
export interface BookingDefaults {
  full_name: string;
  phone: string;
  email: string;
  address: string;
}

interface Props {
  services: PublicService[];
  live: boolean;
  /** Prefill contact details from the signed-in customer's profile. */
  defaults?: BookingDefaults | null;
}

const NOT_CONFIGURED_NOTE =
  "Online booking needs the database. Add your Supabase keys to .env.local (see the README), then reload.";

export function BookingForm({ services, live, defaults }: Props) {
  const defaultServiceId = services[0]?.id ?? "";
  // Next key for added garment rows. Initial row always uses key 1 so the
  // server and client renders agree (a module-level counter broke hydration).
  // Touched only in event handlers, never during render.
  const keySeq = useRef(2);
  const [rows, setRows] = useState<Row[]>([
    { key: 1, garment_label: "", service_id: defaultServiceId, quantity: 1 },
  ]);

  // Prefill contact fields from the account profile when present; the pickup
  // and garment details always start blank.
  const [contact, setContact] = useState({
    full_name: defaults?.full_name ?? "",
    phone: defaults?.phone ?? "",
    email: defaults?.email ?? "",
    address: defaults?.address ?? "",
    pickup_date: "",
    pickup_time_window: "",
    special_instructions: "",
  });
  const [result, setResult] = useState<BookingResult | null>(null);
  const [busy, setBusy] = useState(false);

  const priceByService = useMemo(
    () => new Map(services.map((s) => [s.id, s.price])),
    [services]
  );
  const serviceById = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services]
  );

  const garmentCount = rows.reduce((sum, r) => sum + (r.quantity || 0), 0);
  const estimate = rows.reduce(
    (sum, r) => sum + (r.quantity || 0) * (priceByService.get(r.service_id) ?? 0),
    0
  );

  function setRow(key: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }
  function addRow() {
    const key = keySeq.current++;
    setRows((rs) => [
      ...rs,
      { key, garment_label: "", service_id: defaultServiceId, quantity: 1 },
    ]);
  }
  function removeRow(key: number) {
    setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.key !== key) : rs));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!live || busy) return;
    setBusy(true);
    setResult(null);
    const res = await createOrderAction({
      full_name: contact.full_name,
      phone: contact.phone,
      email: contact.email.trim() || undefined,
      address: contact.address.trim() || undefined,
      pickup_date: contact.pickup_date,
      pickup_time_window: contact.pickup_time_window,
      special_instructions: contact.special_instructions.trim() || undefined,
      items: rows
        .filter((r) => r.garment_label.trim() !== "")
        .map((r) => ({
          garment_label: r.garment_label.trim(),
          service_id: r.service_id,
          quantity: r.quantity,
        })),
    });
    setResult(res);
    setBusy(false);
  }

  function resetForm() {
    keySeq.current = 2;
    setRows([{ key: 1, garment_label: "", service_id: defaultServiceId, quantity: 1 }]);
    setContact({
      full_name: defaults?.full_name ?? "",
      phone: defaults?.phone ?? "",
      email: defaults?.email ?? "",
      address: defaults?.address ?? "",
      pickup_date: "",
      pickup_time_window: "",
      special_instructions: "",
    });
    setResult(null);
  }

  /* ---------------- Success screen ---------------- */
  if (result?.ok) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-emerald-200 bg-emerald-50/50 p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white">
          <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7">
            <path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <h2 className="mt-5 text-2xl font-bold text-slate-900">Pickup scheduled!</h2>
        <p className="mt-2 text-slate-600">
          Thanks for choosing {site.name}. We&apos;ve saved this order to your
          account — follow it from received to ready on your dashboard.
        </p>
        <p className="mt-6 rounded-2xl bg-white p-5 shadow-sm">
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Your order number
          </span>
          <span className="mt-1 block text-3xl font-extrabold tracking-tight text-blue-700">
            {result.orderNo}
          </span>
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a href="/account" className="btn btn-primary">
            View my orders
          </a>
          <button type="button" onClick={resetForm} className="btn btn-secondary">
            Book another pickup
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- Form ---------------- */
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {!live && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {NOT_CONFIGURED_NOTE}
        </div>
      )}

      {defaults?.full_name && (
        <p className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-blue-900">
          Booking as{" "}
          <span className="font-semibold">{defaults.full_name}</span> ·{" "}
          <a href="/account" className="font-semibold underline underline-offset-2 hover:text-blue-700">
            My orders
          </a>
        </p>
      )}

      {/* Contact */}
      <fieldset className="rounded-2xl border border-slate-200 bg-white p-6">
        <legend className="px-1 text-sm font-bold text-slate-900">
          Your details
        </legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="full_name" className="field-label">
              Full name
            </label>
            <input
              id="full_name"
              className="field"
              required
              autoComplete="name"
              value={contact.full_name}
              onChange={(e) => setContact({ ...contact, full_name: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="phone" className="field-label">
              Phone number
            </label>
            <input
              id="phone"
              className="field"
              required
              type="tel"
              autoComplete="tel"
              placeholder="(555) 014-7886"
              value={contact.phone}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="email" className="field-label">
              Email <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="email"
              className="field"
              type="email"
              autoComplete="email"
              value={contact.email}
              onChange={(e) => setContact({ ...contact, email: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="address" className="field-label">
              Pickup address{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="address"
              className="field"
              autoComplete="street-address"
              placeholder="Needed for door pickup"
              value={contact.address}
              onChange={(e) => setContact({ ...contact, address: e.target.value })}
            />
          </div>
        </div>
      </fieldset>

      {/* Pickup window */}
      <fieldset className="rounded-2xl border border-slate-200 bg-white p-6">
        <legend className="px-1 text-sm font-bold text-slate-900">
          When should we pick up?
        </legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="pickup_date" className="field-label">
              Pickup date
            </label>
            <input
              id="pickup_date"
              className="field"
              required
              type="date"
              min={todayISO()}
              value={contact.pickup_date}
              onChange={(e) => setContact({ ...contact, pickup_date: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="pickup_time_window" className="field-label">
              Time window
            </label>
            <select
              id="pickup_time_window"
              className="field"
              required
              value={contact.pickup_time_window}
              onChange={(e) =>
                setContact({ ...contact, pickup_time_window: e.target.value })
              }
            >
              <option value="">Choose a window…</option>
              {site.pickupWindows.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-4 text-xs text-slate-500">{site.turnaroundNote}</p>
      </fieldset>

      {/* Garments */}
      <fieldset className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <legend className="px-1 text-sm font-bold text-slate-900">
            Your garments
          </legend>
          <span className="text-xs text-slate-500">{garmentCount} item(s)</span>
        </div>
        <div className="mt-4 space-y-4">
          {rows.map((row, i) => {
            const svc = serviceById.get(row.service_id);
            return (
              <div
                key={row.key}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-40 flex-1">
                    <label htmlFor={`g_${row.key}`} className="field-label">
                      Garment {i + 1}
                    </label>
                    <input
                      id={`g_${row.key}`}
                      className="field"
                      required
                      placeholder="e.g. 2 dress shirts, wool coat"
                      value={row.garment_label}
                      onChange={(e) =>
                        setRow(row.key, { garment_label: e.target.value })
                      }
                    />
                  </div>
                  <div className="w-full sm:w-56">
                    <label htmlFor={`s_${row.key}`} className="field-label">
                      Service
                    </label>
                    <select
                      id={`s_${row.key}`}
                      className="field"
                      value={row.service_id}
                      onChange={(e) => setRow(row.key, { service_id: e.target.value })}
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {formatMoney(s.price)}/{s.unit}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-24">
                    <label htmlFor={`q_${row.key}`} className="field-label">
                      Qty
                    </label>
                    <input
                      id={`q_${row.key}`}
                      className="field"
                      type="number"
                      min={1}
                      max={99}
                      value={row.quantity}
                      onChange={(e) =>
                        setRow(row.key, { quantity: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </div>
                  <div className="flex items-center pb-2.5">
                    {svc && (
                      <span className="mr-3 hidden text-sm font-semibold text-slate-700 md:inline">
                        {formatMoney((priceByService.get(row.service_id) ?? 0) * row.quantity)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeRow(row.key)}
                      disabled={rows.length === 1}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      aria-label="Remove garment"
                    >
                      <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                        <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <button type="button" onClick={addRow} className="mt-4 text-sm font-semibold text-blue-700 hover:text-blue-800">
          + Add another garment
        </button>
      </fieldset>

      {/* Special instructions */}
      <fieldset className="rounded-2xl border border-slate-200 bg-white p-6">
        <legend className="px-1 text-sm font-bold text-slate-900">
          Anything we should know?
        </legend>
        <label htmlFor="special_instructions" className="field-label">
          Special instructions <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <textarea
          id="special_instructions"
          className="field resize-y"
          rows={3}
          placeholder="Stains to treat, delicate fabrics, door code…"
          value={contact.special_instructions}
          onChange={(e) =>
            setContact({ ...contact, special_instructions: e.target.value })
          }
        />
      </fieldset>

      {result && !result.ok && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {result.error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/60 p-5">
        <div>
          <p className="text-sm text-slate-600">
            {garmentCount} item(s) · Estimated total
          </p>
          <p className="text-2xl font-extrabold text-blue-700">{formatMoney(estimate)}</p>
        </div>
        <button type="submit" className="btn btn-primary" disabled={!live || busy}>
          {busy ? "Scheduling…" : "Schedule pickup"}
        </button>
      </div>
    </form>
  );
}

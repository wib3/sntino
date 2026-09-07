import Link from "next/link";
import { formatMoney } from "@/lib/format";
import type { PublicService } from "@/lib/queries";

export function ServiceCard({ service }: { service: PublicService }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-slate-900">{service.name}</h3>
        <p className="whitespace-nowrap text-base font-bold text-blue-700">
          {formatMoney(service.price)}
        </p>
      </div>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">
        {service.description}
      </p>
      <p className="mt-1 text-xs text-slate-400">per {service.unit}</p>
      <div className="mt-4 border-t border-slate-100 pt-4">
        <Link
          href="/book"
          className="text-sm font-semibold text-blue-700 transition hover:text-blue-800"
        >
          Book this service →
        </Link>
      </div>
    </div>
  );
}

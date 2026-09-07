export function PageHero({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <section className="border-b border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        {eyebrow ? (
          <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-slate-900">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-3 max-w-2xl text-lg text-slate-600">{subtitle}</p>
        ) : null}
      </div>
    </section>
  );
}

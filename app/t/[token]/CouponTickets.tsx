export interface CouponOffer {
  code: string;
  minimum: number;
  discount: number;
  startsOn: string | null;
}

interface Props {
  offers: CouponOffer[];
  subtotal: number;
  busy: boolean;
  apply: (code: string) => void;
}

export default function CouponTickets({ offers, subtotal, busy, apply }: Props) {
  const sharedDate = offers.every(offer => offer.startsOn === offers[0].startsOn)
    ? offers[0]?.startsOn : null;

  return (
    <section className="mt-4" aria-label="New Year offers">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-1 text-xs">
        <h4 className="font-bold text-stone-800">New Year offers</h4>
        {sharedDate && <span className="rounded-full bg-amber-100 px-2 py-1 font-semibold text-amber-950">Starts {sharedDate}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {offers.map(({ code, minimum, discount, startsOn }, index) => {
          const needed = Math.ceil(minimum - subtotal);
          const eligible = !startsOn && needed <= 0;
          const best = eligible && index === 0;
          return (
            <div key={code} className={`relative flex min-w-0 flex-col overflow-hidden rounded-xl border ${best
              ? "border-emerald-500 bg-emerald-50 text-emerald-950"
              : "border-[#f0dcc4] bg-linear-to-br from-[#fffaf2] to-[#fff1df] text-[#69350f]"}`}>
              <div className="flex-1 px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-x-1">
                  <strong className="text-lg font-black tracking-tight tabular-nums">₹{discount} off</strong>
                  {best && <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">Best</span>}
                </div>
                <p className="text-xs">On ₹{minimum} or more</p>
              </div>
              <div className="relative mx-2 border-t border-dashed border-current/30">
                <span aria-hidden="true" className="absolute -left-4 -top-1.5 size-3 rounded-full bg-white" />
                <span aria-hidden="true" className="absolute -right-4 -top-1.5 size-3 rounded-full bg-white" />
              </div>
              <div className="px-2.5 py-2">
                <p className="font-mono text-xs font-bold tracking-wide">{code}</p>
                {eligible ? (
                  <button type="button" disabled={busy} aria-label={`Apply ${code}`} onClick={() => apply(code)}
                    className={`mt-1.5 min-h-11 w-full rounded-lg text-xs font-bold text-white transition active:scale-95 disabled:opacity-60 ${best ? "bg-emerald-800 hover:bg-emerald-900" : "bg-stone-900 hover:bg-stone-700"}`}>
                    Apply ₹{discount} off
                  </button>
                ) : !sharedDate && (
                  <p className="mt-1 text-xs font-semibold">{startsOn ? `Starts ${startsOn}` : `Add ₹${needed} more`}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-stone-600">Minimums apply to this order before tax.</p>
    </section>
  );
}

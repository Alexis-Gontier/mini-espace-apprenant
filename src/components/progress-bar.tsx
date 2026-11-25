export function ProgressBar({ value }: { value: number }) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));

  return (
    <div className="flex items-center gap-3">
      <div
        role="progressbar"
        aria-label="Progression"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200"
      >
        <div
          className="h-full rounded-full bg-emerald-600 transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="w-12 text-right text-sm tabular-nums text-zinc-700">
        {percent} %
      </span>
    </div>
  );
}

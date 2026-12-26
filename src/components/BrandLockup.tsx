import BrandIcon from './BrandIcon';

/** Shared name and mark for public navigation and the footer. */
export default function BrandLockup() {
  return (
    <div className="inline-flex items-center gap-2">
      <div className="p-1.5 bg-[var(--accent)]/10 rounded-lg text-[var(--accent)]">
        <BrandIcon size={20} />
      </div>
      <div className="font-serif font-bold text-[20px] tracking-[-0.02em]">Bravlo</div>
    </div>
  );
}

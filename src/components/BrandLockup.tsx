import BrandIcon from './BrandIcon';

/** Shared name and mark for public navigation and the footer. */
export default function BrandLockup() {
  return (
    <div className="inline-flex items-center gap-2">
      <BrandIcon size={30} />
      <div className="font-serif font-bold text-[26px] tracking-[-0.02em]">Bravlo</div>
    </div>
  );
}

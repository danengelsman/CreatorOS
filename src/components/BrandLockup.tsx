/** Use the kit's outlined lettering so the logo is independent of installed fonts. */
export default function BrandLockup({
  width = 160,
  stacked = false,
}: {
  width?: number;
  stacked?: boolean;
}) {
  return (
    <img
      src={stacked ? '/brand/logos/stacked-primary.svg' : '/brand/logos/horizontal-primary.svg'}
      width={width}
      height={stacked ? width : width * 0.3}
      className="block max-w-full h-auto"
      alt="Bravlo"
    />
  );
}

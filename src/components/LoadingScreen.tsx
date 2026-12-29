import BrandIcon from './BrandIcon';

// Match the first paint in index.html. Suspense removes this screen as soon
// as its content is ready, even if the delayed feedback hasn't appeared.
export default function LoadingScreen() {
  return (
    <div className="bravlo-launch" role="status" aria-label="Opening Bravlo">
      <BrandIcon size={136} alt="Bravlo" />
      <div className="bravlo-launch-feedback">
        Opening your workspace
        <div className="bravlo-launch-track" aria-hidden="true" />
      </div>
    </div>
  );
}

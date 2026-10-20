export default function ProgressBar({ value = 0, size = 'md', className = '' }) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className={`db-progress-track ${size === 'sm' ? 'sm' : ''} ${className}`}>
      <div
        className={`db-progress-fill ${size === 'sm' ? 'sm' : ''}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

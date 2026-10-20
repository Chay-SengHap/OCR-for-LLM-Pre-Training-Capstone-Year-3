export default function StatusDot({ status = 'offline', size = 8 }) {
  return (
    <span
      className={`db-status-dot ${status}`}
      style={{ width: size, height: size }}
      title={status.charAt(0).toUpperCase() + status.slice(1)}
    />
  );
}

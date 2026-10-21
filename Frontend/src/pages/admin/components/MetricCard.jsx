export default function MetricCard({ icon: Icon, label, value, subtitle }) {
  return (
    <div className="db-card db-metric-card">
      <div className="db-metric-head">
        <span className="db-metric-label">{label}</span>
        {Icon && (
          <span className="db-metric-icon">
            <Icon size={14} />
          </span>
        )}
      </div>
      <div className="db-metric-value">{value}</div>
      {subtitle && <div className="db-metric-sub">{subtitle}</div>}
    </div>
  );
}


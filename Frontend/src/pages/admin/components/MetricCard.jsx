const VARIANTS = [
  { bg: 'var(--surface-2)', dot: 'var(--ink-muted)' },
  { bg: 'var(--green-soft)', dot: 'var(--green)' },
  { bg: 'var(--accent-soft)', dot: 'var(--accent)' },
  { bg: 'var(--amber-soft)', dot: 'var(--amber)' },
];

export default function MetricCard({ icon: Icon, label, value, subtitle, variant = 0 }) {
  const v = VARIANTS[variant % VARIANTS.length];

  return (
    <div className="db-card db-metric-card">
      <div className="flex items-center gap-2">
        <div className="db-metric-dot" style={{ background: v.bg }}>
          <Icon size={14} style={{ color: v.dot }} />
        </div>
        <span className="db-metric-label">{label}</span>
      </div>
      <div className="db-metric-value">{value}</div>
      {subtitle && <div className="db-metric-sub">{subtitle}</div>}
    </div>
  );
}

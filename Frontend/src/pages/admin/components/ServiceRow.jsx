import { RefreshCw } from 'lucide-react';
import StatusDot from './StatusDot';

export default function ServiceRow({ service, onToggle, onRestart }) {
  const isOn = service.status !== 'offline';

  return (
    <div className="db-service-row">
      <StatusDot status={service.status} />
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium" style={{ color: 'var(--ink)' }}>
          {service.name}
        </div>
        <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          {service.desc}
        </div>
      </div>
      <span
        className="text-[11px]"
        style={{ color: 'var(--ink-muted)', fontFamily: "'SF Mono','Fira Code',monospace" }}
      >
        :{service.port}
      </span>
      <label className="db-toggle">
        <input
          type="checkbox"
          checked={isOn}
          onChange={() => onToggle(service.id)}
        />
        <span className="db-toggle-track" />
      </label>
      <button
        className="db-btn-icon"
        title="Restart service"
        onClick={() => onRestart(service.id)}
        disabled={!isOn}
        style={{ opacity: isOn ? 1 : 0.3 }}
      >
        <RefreshCw size={14} />
      </button>
    </div>
  );
}

import { useRef, useEffect } from 'react';
import { Copy, Trash2, Terminal } from 'lucide-react';
import toast from 'react-hot-toast';

export default function TerminalLog({ logs = [], onClear }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const handleCopy = () => {
    const text = logs.map((l) => `[${l.ts}] [${l.level.toUpperCase()}] ${l.msg}`).join('\n');
    navigator.clipboard.writeText(text).then(() => {
      toast.success('Logs copied to clipboard');
    });
  };

  return (
    <div>
      <div className="db-terminal-header">
        <div className="flex items-center gap-3">
          <div className="db-terminal-dots">
            <span className="db-terminal-dot" style={{ background: '#FF5F57' }} />
            <span className="db-terminal-dot" style={{ background: '#FFBD2E' }} />
            <span className="db-terminal-dot" style={{ background: '#28CA42' }} />
          </div>
          <span className="text-[12px] font-medium" style={{ color: '#8B8FA3' }}>
            <Terminal size={13} className="inline mr-1.5" style={{ verticalAlign: '-2px' }} />
            Pipeline Events
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            className="db-btn-icon"
            onClick={handleCopy}
            title="Copy logs"
            style={{ color: '#8B8FA3', width: 28, height: 28 }}
          >
            <Copy size={13} />
          </button>
          {onClear && (
            <button
              className="db-btn-icon"
              onClick={onClear}
              title="Clear logs"
              style={{ color: '#8B8FA3', width: 28, height: 28 }}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>
      <div className="db-terminal db-terminal-body" ref={scrollRef}>
        {logs.length === 0 ? (
          <div className="text-center py-6" style={{ color: '#50536B' }}>
            No events recorded yet.
          </div>
        ) : (
          logs.map((log, i) => (
            <div key={i} className="db-log-line">
              <span className="db-log-ts">{log.ts}</span>
              <span className={`db-log-${log.level}`}>
                [{log.level.toUpperCase().padEnd(5)}]
              </span>
              <span className="db-log-msg">{log.msg}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

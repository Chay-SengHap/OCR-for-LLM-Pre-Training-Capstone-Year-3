import { ChevronLeft, ChevronRight, Sun, Moon, LogOut, Download, Database } from 'lucide-react';
import Avatar from './Avatar';
import ProgressBar from './ProgressBar';

export default function Sidebar({
  navItems,
  activeTab,
  setActiveTab,
  collapsed,
  setCollapsed,
  currentUser,
  theme,
  toggleTheme,
  onLogout,
  overallProgressPercentage,
  uniqueCompletedImages,
  totalDatasetImages,
  onExportJsonl,
  annotators,
  assignments,
}) {
  const isDark = theme === 'dark';

  const getCount = (item) => {
    if (item.countKey === 'annotators') return annotators.length;
    if (item.countKey === 'assignments') return assignments.length;
    return null;
  };

  return (
    <aside className={`db-sidebar ${collapsed ? 'collapsed' : ''}`}>
      {/* Collapse toggle */}
      <button
        className="db-collapse-toggle"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      {/* Brand */}
      <div className="db-brand">
        <div className="db-hide-collapsed">
          <span className="db-brand-title">Khmer OCR</span>
          <span className="db-brand-sub">LLM Pre-training</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="db-nav" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const count = getCount(item);
          return (
            <button
              key={item.id}
              className={`db-nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={18} strokeWidth={2} />
              <span className="db-hide-collapsed">{item.label}</span>
              {count !== null && (
                <span className="db-nav-badge db-hide-collapsed">{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Dataset Status Card */}
      <div className="db-sidebar-card db-hide-collapsed">
        <div className="flex items-center gap-2 mb-2">
          <Database size={14} style={{ color: 'var(--accent)' }} />
          <span className="text-[12px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Dataset Status
          </span>
        </div>
        <div className="mb-2">
          <strong className="text-[15px]" style={{ fontWeight: 700 }}>
            {uniqueCompletedImages.toLocaleString()}
          </strong>
          <span className="text-[11px] ml-1" style={{ color: 'var(--ink-muted)' }}>
            / {totalDatasetImages.toLocaleString()} images
          </span>
        </div>
        <ProgressBar value={overallProgressPercentage} size="sm" />
        <div className="text-[11px] mt-1.5" style={{ color: 'var(--ink-muted)' }}>
          {overallProgressPercentage}% ground truth
        </div>
        <button
          className="db-btn db-btn-outline w-full mt-3 justify-center text-[12px]"
          onClick={onExportJsonl}
        >
          <Download size={13} />
          Export JSONL
        </button>
      </div>

      {/* Footer: Profile + Actions */}
      <div className="db-sidebar-footer">
        <div className="flex items-center gap-2.5 mb-3 db-hide-collapsed">
          <Avatar
            name={`${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`}
            size={34}
          />
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold truncate">
              {currentUser?.firstName} {currentUser?.lastName}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Admin
            </div>
          </div>
        </div>
        <div className="flex gap-1">
          <button
            className="db-btn db-btn-ghost flex-1 text-[12px] justify-center"
            onClick={toggleTheme}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
            <span className="db-hide-collapsed">{isDark ? 'Light' : 'Dark'}</span>
          </button>
          <button
            className="db-btn db-btn-ghost flex-1 text-[12px] justify-center"
            onClick={onLogout}
            title="Sign out"
          >
            <LogOut size={14} />
            <span className="db-hide-collapsed">Sign out</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

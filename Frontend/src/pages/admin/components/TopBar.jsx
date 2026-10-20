import { RefreshCw, Layers, Plus, Download } from 'lucide-react';

export default function TopBar({
  activeTab,
  navItems,
  loading,
  onRefresh,
  onAssignRange,
  onCreateAnnotator,
  onExportJsonl,
}) {
  const tabLabel = navItems.find((n) => n.id === activeTab)?.label || 'Dashboard';

  const PAGE_TITLES = {
    overview: 'OCR Dataset Overview',
    annotators: 'Annotator Team Management',
    assignments: 'Image Range Assignments',
    statistics: 'Annotation Progress Analytics',
    logs: 'Pipeline Event Logs',
    settings: 'System Settings',
  };

  return (
    <header className="db-topbar">
      <div>
        <div className="db-breadcrumbs">
          <span>OCR Management</span>
          <span style={{ opacity: 0.4 }}>/</span>
          <span className="db-crumb-active">{tabLabel}</span>
        </div>
        <h1 className="db-page-title">{PAGE_TITLES[activeTab] || tabLabel}</h1>
      </div>

      <div className="flex items-center gap-2 flex-wrap db-topbar-actions">
        <button
          className="db-btn db-btn-outline"
          onClick={onRefresh}
          disabled={loading}
          title="Refresh latest progress from server"
        >
          <RefreshCw size={14} className={loading ? 'db-spinning' : ''} />
          <span>Sync</span>
        </button>

        <button className="db-btn db-btn-primary" onClick={onAssignRange}>
          <Layers size={15} />
          <span>Assign Range</span>
        </button>

        <button className="db-btn db-btn-accent" onClick={onCreateAnnotator}>
          <Plus size={15} />
          <span>New Annotator</span>
        </button>

        <button className="db-btn db-btn-outline" onClick={onExportJsonl}>
          <Download size={15} />
          <span>Export JSONL</span>
        </button>
      </div>
    </header>
  );
}

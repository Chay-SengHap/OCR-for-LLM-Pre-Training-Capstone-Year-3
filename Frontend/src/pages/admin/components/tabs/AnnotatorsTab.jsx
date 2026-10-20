import { Search, X, Plus, Layers, Edit3, UserX, UserCheck } from 'lucide-react';
import Avatar from '../Avatar';
import ProgressBar from '../ProgressBar';

const FILTER_OPTIONS = [
  { key: 'ALL', label: 'All' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'NOT_STARTED', label: 'Not Started' },
  { key: 'LOW_PROGRESS', label: '< 50%' },
];

export default function AnnotatorsTab({
  filteredAnnotators,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  onCreateAnnotator,
  onEditAnnotator,
  onToggleStatus,
  onAssignRange,
}) {
  return (
    <div className="p-6 space-y-4">
      {/* Filter Bar */}
      <div className="db-card flex items-center gap-3 p-3 flex-wrap">
        <div className="db-search-box">
          <Search size={15} className="db-search-icon" />
          <input
            type="text"
            placeholder="Search by name, email, or range…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              className="db-btn-icon"
              onClick={() => setSearchQuery('')}
              style={{
                position: 'absolute',
                right: 4,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 24,
                height: 24,
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {FILTER_OPTIONS.map((f) => (
            <button
              key={f.key}
              className={`db-filter-chip ${statusFilter === f.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button className="db-btn db-btn-primary ml-auto" onClick={onCreateAnnotator}>
          <Plus size={15} />
          <span>Create Annotator</span>
        </button>
      </div>

      {/* Annotator Table */}
      <section className="db-card">
        <div className="flex items-center justify-between p-4 pb-0">
          <div>
            <h2 className="text-[14px] font-semibold">
              Annotator Roster ({filteredAnnotators.length})
            </h2>
            <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
              Manage accounts, monitor volume, and assign image batches
            </p>
          </div>
        </div>
        <div className="db-table-wrap p-4 pt-3">
          <table className="db-table">
            <thead>
              <tr>
                <th>Annotator</th>
                <th>Email / Username</th>
                <th>Assigned Range</th>
                <th>Assigned</th>
                <th>Completed</th>
                <th>Remaining</th>
                <th>Progress</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAnnotators.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8" style={{ color: 'var(--ink-muted)' }}>
                    No annotators match your search or filter.
                  </td>
                </tr>
              ) : (
                filteredAnnotators.map((ann) => (
                  <tr key={ann.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={ann.name} size={32} />
                        <div>
                          <div className="font-medium text-[13px]">{ann.name}</div>
                          <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            @{ann.username}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                      {ann.email}
                    </td>
                    <td>
                      <span className="db-range-tag">{ann.assignedRange}</span>
                    </td>
                    <td>{ann.assignedCount.toLocaleString()}</td>
                    <td className="font-semibold" style={{ color: 'var(--accent)' }}>
                      {ann.completedCount.toLocaleString()}
                    </td>
                    <td style={{ color: 'var(--ink-muted)' }}>
                      {ann.remainingCount.toLocaleString()}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={ann.progress} size="sm" className="w-16" />
                        <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                          {ann.progress}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`db-status-badge ${ann.status.toLowerCase()}`}>
                        {!ann.isActive ? 'Inactive' : ann.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          className="db-btn-icon"
                          title="Assign new range"
                          onClick={() => onAssignRange(ann.id)}
                        >
                          <Layers size={14} />
                        </button>
                        <button
                          className="db-btn-icon"
                          title="Edit details"
                          onClick={() => onEditAnnotator(ann)}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          className="db-btn-icon"
                          title={ann.isActive ? 'Deactivate' : 'Activate'}
                          onClick={() => onToggleStatus(ann)}
                          style={{ color: ann.isActive ? 'var(--red)' : 'var(--green)' }}
                        >
                          {ann.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

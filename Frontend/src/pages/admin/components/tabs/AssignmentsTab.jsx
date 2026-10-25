import { Layers, Plus, AlertTriangle, Check, Trash2 } from 'lucide-react';
import Avatar from '../Avatar';

export default function AssignmentsTab({
  totalDatasetImages = 6000,
  assignments = [],
  onAssignRange,
  onDeleteAssignment,
}) {
  const totalAssignedImages = assignments.reduce((acc, curr) => {
    const s = parseInt(curr.startIndex, 10);
    const e = parseInt(curr.endIndex, 10);
    return !isNaN(s) && !isNaN(e) && e >= s ? acc + (e - s + 1) : acc;
  }, 0);
  const unassignedImagesCount = Math.max(0, totalDatasetImages - totalAssignedImages);
  const allocationPercent = totalDatasetImages > 0 ? Math.min(100, Math.round((totalAssignedImages / totalDatasetImages) * 100)) : 0;

  return (
    <div className="p-6 space-y-4">
      {/* Range Overview Status Bar */}
      <section className="db-card p-4 flex items-center justify-between gap-5 flex-wrap">
        <div className="flex items-center gap-6 flex-wrap flex-1">
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              Index boundaries
            </span>
            <span className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
              #1 — #{totalDatasetImages.toLocaleString()}
            </span>
          </div>

          <div style={{ width: 1, height: 28, background: 'var(--border)' }} />

          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              Corpus allocated
            </span>
            <span className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
              {totalAssignedImages.toLocaleString()}{' '}
              <span className="text-[11.5px] font-normal" style={{ color: 'var(--ink-muted)' }}>
                / {totalDatasetImages.toLocaleString()} ({allocationPercent}%)
              </span>
            </span>
          </div>

          <div className="flex flex-col gap-1.5 flex-1" style={{ minWidth: 140, maxWidth: 220 }}>
            <div style={{ width: '100%', height: 4, background: 'var(--border)', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ width: `${allocationPercent}%`, height: '100%', background: 'var(--brand)', borderRadius: 99 }} />
            </div>
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {unassignedImagesCount.toLocaleString()} images unassigned
            </span>
          </div>

          <div style={{ width: 1, height: 28, background: 'var(--border)' }} />

          <div className="flex flex-col gap-0.5">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              Active partitions
            </span>
            <span className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
              {assignments.length}{' '}
              <span className="text-[11.5px] font-normal" style={{ color: 'var(--ink-muted)' }}>
                {assignments.length === 1 ? 'segment' : 'segments'}
              </span>
            </span>
          </div>
        </div>

        <button className="db-btn db-btn-primary" onClick={() => onAssignRange()}>
          <Plus size={14} strokeWidth={2.4} />
          <span>Assign range</span>
        </button>
      </section>

      {/* Table */}
      <section className="db-card">
        <div className="flex items-center justify-between p-4 pb-0">
          <div>
            <h2 className="text-[14px] font-semibold">
              All Assigned Partitions ({assignments.length})
            </h2>
            <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
              Active index boundaries and assigned annotators
            </p>
          </div>
        </div>
        <div className="db-table-wrap p-4 pt-3">
          <table className="db-table">
            <thead>
              <tr>
                <th>Range Window</th>
                <th>Total Images</th>
                <th>Assigned Annotator</th>
                <th>Partition Type</th>
                <th>Date Assigned</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8" style={{ color: 'var(--ink-muted)' }}>
                    No image ranges assigned yet. Click "Assign Range" to create one.
                  </td>
                </tr>
              ) : (
                assignments.map((asg) => {
                  const count = asg.endIndex - asg.startIndex + 1;
                  const isOverlap = assignments.some(
                    (other) =>
                      other.id !== asg.id &&
                      asg.startIndex <= other.endIndex &&
                      asg.endIndex >= other.startIndex
                  );

                  return (
                    <tr key={asg.id}>
                      <td>
                        <span className="db-range-tag">
                          #{asg.startIndex.toLocaleString()} — #{asg.endIndex.toLocaleString()}
                        </span>
                      </td>
                      <td className="font-semibold">{count.toLocaleString()} images</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar name={asg.assigneeName} size={24} />
                          <span className="font-medium text-[12px]">{asg.assigneeName}</span>
                        </div>
                      </td>
                      <td>
                        {isOverlap ? (
                          <span className="db-tag-overlap">
                            <AlertTriangle size={12} />
                            <span>Cross-validation overlap</span>
                          </span>
                        ) : (
                          <span className="db-tag-unique">
                            <Check size={13} strokeWidth={2.4} />
                            <span>Unique segment</span>
                          </span>
                        )}
                      </td>
                      <td className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                        {asg.createdAt
                          ? new Date(asg.createdAt).toLocaleDateString()
                          : 'Recent'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          className="db-btn-icon"
                          title="Remove assignment"
                          onClick={() => onDeleteAssignment(asg)}
                          style={{ color: 'var(--red)' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

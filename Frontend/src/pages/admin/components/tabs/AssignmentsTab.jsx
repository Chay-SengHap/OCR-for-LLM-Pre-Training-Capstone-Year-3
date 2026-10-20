import { Layers, Plus, AlertTriangle, Check, Trash2 } from 'lucide-react';
import Avatar from '../Avatar';

export default function AssignmentsTab({
  totalDatasetImages,
  assignments,
  onAssignRange,
  onDeleteAssignment,
}) {
  return (
    <div className="p-6 space-y-4">
      {/* Banner */}
      <section className="db-card db-banner flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span
              className="text-[11px] font-medium px-2 py-0.5 rounded inline-flex items-center gap-1"
              style={{ background: 'var(--green-soft)', color: 'var(--green)' }}
            >
              <Layers size={11} />
              {totalDatasetImages.toLocaleString()} Image Sequential Dataset
            </span>
          </div>
          <h2 className="text-[16px] font-semibold mb-1">Manual Image Range Allocation</h2>
          <p className="text-[13px] max-w-lg" style={{ color: 'var(--ink-muted)', lineHeight: 1.5 }}>
            Assign discrete index windows (1 to {totalDatasetImages.toLocaleString()}) to individual
            annotators. Overlapping ranges are supported for independent cross-annotation and quality
            verification.
          </p>
        </div>
        <button className="db-btn db-btn-primary" onClick={() => onAssignRange()}>
          <Plus size={15} />
          <span>Assign New Range</span>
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
                    No image ranges assigned yet. Click "Assign New Range" to create one.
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
                            <AlertTriangle size={11} />
                            Cross-Validation Overlap
                          </span>
                        ) : (
                          <span className="db-tag-unique">
                            <Check size={11} />
                            Unique Segment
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

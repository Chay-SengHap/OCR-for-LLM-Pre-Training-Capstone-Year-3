import { Database, CheckCircle2, Clock, Users, FileText, Plus } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend,
} from 'recharts';
import MetricCard from '../MetricCard';
import ProgressBar from '../ProgressBar';
import ServiceRow from '../ServiceRow';
import TerminalLog from '../TerminalLog';
import Avatar from '../Avatar';

export default function OverviewTab({
  totalDatasetImages,
  uniqueCompletedImages,
  pendingImages,
  overallProgressPercentage,
  activeAnnotatorsCount,
  annotators,
  assignments,
  chartData,
  isDark,
  services,
  logs,
  onToggleService,
  onRestartService,
  onAssignRange,
  setActiveTab,
}) {
  return (
    <div className="p-6 space-y-5">
      {/* ── Progress Banner ── */}
      <section className="db-card db-banner">
        <div className="flex items-center justify-between gap-6 flex-wrap">
          <div>
            <span className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
              LLM Training Corpus
            </span>
            <h2 className="text-[18px] font-semibold mt-0.5 mb-1">
              Dataset Preparation Progress
            </h2>
            <p className="text-[13px] max-w-md" style={{ color: 'var(--ink-muted)', lineHeight: 1.5 }}>
              {uniqueCompletedImages.toLocaleString()} of {totalDatasetImages.toLocaleString()} printed
              Khmer images fully annotated and verified.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[28px] font-bold" style={{ letterSpacing: '-1px' }}>
              {overallProgressPercentage}%
            </div>
            <div className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
              {pendingImages.toLocaleString()} remaining
            </div>
          </div>
        </div>
        <ProgressBar value={overallProgressPercentage} className="mt-4" />
      </section>

      {/* ── Metric Cards ── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={Database}
          label="Total Dataset"
          value={totalDatasetImages.toLocaleString()}
          subtitle={`Printed Khmer images (1–${totalDatasetImages.toLocaleString()})`}
          variant={0}
        />
        <MetricCard
          icon={CheckCircle2}
          label="Completed"
          value={uniqueCompletedImages.toLocaleString()}
          subtitle={`${overallProgressPercentage}% of full training corpus`}
          variant={1}
        />
        <MetricCard
          icon={Clock}
          label="Pending Work"
          value={pendingImages.toLocaleString()}
          subtitle="Images awaiting text correction"
          variant={3}
        />
        <MetricCard
          icon={Users}
          label="Active Team"
          value={String(activeAnnotatorsCount)}
          subtitle={`${annotators.length} total annotators onboarded`}
          variant={2}
        />
      </section>

      {/* ── Two-column: Chart + Services ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart */}
        <section className="db-card">
          <div className="flex items-center justify-between p-4 pb-0">
            <div>
              <h2 className="text-[14px] font-semibold">Annotator Progress</h2>
              <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                Completed vs remaining per team member
              </p>
            </div>
            <button className="db-pill-btn" onClick={() => setActiveTab('statistics')}>
              View Analytics
            </button>
          </div>
          <div className="p-4" style={{ height: 240 }}>
            {chartData.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center h-full text-[12px]"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Users size={28} className="mb-2 opacity-40" />
                No annotators in database yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={4} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 4"
                    stroke={isDark ? '#3F3F46' : '#E5E7EB'}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: isDark ? '#A1A1AA' : '#6B7280' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: isDark ? '#A1A1AA' : '#6B7280' }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: isDark ? '#27272A' : '#FFFFFF',
                      borderRadius: 10,
                      border: `1px solid ${isDark ? '#3F3F46' : '#E5E7EB'}`,
                      fontSize: 12,
                      color: isDark ? '#F9FAFB' : '#1F2937',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                    }}
                  />
                  <Legend
                    iconType="circle"
                    wrapperStyle={{ fontSize: 11, paddingTop: 8, color: isDark ? '#A1A1AA' : '#6B7280' }}
                  />
                  <Bar dataKey="Completed" fill={isDark ? '#BEF264' : '#84CC16'} radius={[4, 4, 0, 0]} barSize={12} />
                  <Bar dataKey="Remaining" fill={isDark ? '#A78BFA' : '#CBD5E1'} radius={[4, 4, 0, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Pipeline Services */}
        <section className="db-card flex flex-col">
          <div className="flex items-center justify-between p-4 pb-0">
            <div>
              <h2 className="text-[14px] font-semibold">Pipeline Services</h2>
              <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
                OCR processing microservices
              </p>
            </div>
          </div>
          <div className="mt-2 flex-1">
            {services.map((svc) => (
              <ServiceRow
                key={svc.id}
                service={svc}
                onToggle={onToggleService}
                onRestart={onRestartService}
              />
            ))}
          </div>
        </section>
      </div>

      {/* ── Terminal Log ── */}
      <TerminalLog logs={logs} />

      {/* ── Annotator Snapshot ── */}
      <section className="db-card">
        <div className="flex items-center justify-between p-4 pb-0">
          <div>
            <h2 className="text-[14px] font-semibold">Annotator Performance</h2>
            <p className="text-[12px]" style={{ color: 'var(--ink-muted)' }}>
              Latest completion rates and progress
            </p>
          </div>
          <button className="db-pill-btn" onClick={() => setActiveTab('annotators')}>
            Manage All
          </button>
        </div>
        <div className="db-table-wrap p-4 pt-3">
          <table className="db-table">
            <thead>
              <tr>
                <th>Annotator</th>
                <th>Assigned Range</th>
                <th>Assigned</th>
                <th>Completed</th>
                <th>Remaining</th>
                <th>Progress</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {annotators.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8" style={{ color: 'var(--ink-muted)' }}>
                    No annotators in database yet. Click "New Annotator" to add one.
                  </td>
                </tr>
              ) : (
                annotators.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={a.name} size={30} />
                        <div>
                          <div className="font-medium text-[13px]">{a.name}</div>
                          <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            {a.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="db-range-tag">{a.assignedRange}</span>
                    </td>
                    <td>{(a.assignedCount || 0).toLocaleString()}</td>
                    <td className="font-semibold" style={{ color: 'var(--accent)' }}>
                      {(a.completedCount || 0).toLocaleString()}
                    </td>
                    <td style={{ color: 'var(--ink-muted)' }}>
                      {(a.remainingCount || 0).toLocaleString()}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={a.progress || 0} size="sm" className="w-16" />
                        <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                          {a.progress || 0}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`db-status-badge ${(a.status || 'NOT_STARTED').toLowerCase()}`}>
                        {a.status === 'COMPLETED' && 'Completed'}
                        {a.status === 'IN_PROGRESS' && 'In Progress'}
                        {(!a.status || a.status === 'NOT_STARTED') && 'Not Started'}
                      </span>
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

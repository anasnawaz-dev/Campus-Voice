import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ClipboardList, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { computeIssueStats, deleteIssue, fetchMyIssues, toggleUpvote } from '../services/issueService';
import { ISSUE_STATUSES } from '../constants/issues';
import IssueCard from '../components/IssueCard';
import EmptyState from '../components/EmptyState';

export default function MyIssuesPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [allMyIssues, setAllMyIssues] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  const loadMyIssues = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await fetchMyIssues({
        status: 'All',
        userId: user.id,
        isAdmin,
      });
      setAllMyIssues(data);
    } catch (err) {
      showToast(err.message || 'Failed to load your submissions.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, isAdmin, showToast]);

  useEffect(() => {
    loadMyIssues();
  }, [loadMyIssues]);

  const stats = computeIssueStats(allMyIssues);
  const visibleIssues =
    statusFilter === 'All'
      ? allMyIssues
      : allMyIssues.filter((i) => i.status === statusFilter);

  const handleToggleUpvote = async (issue) => {
    const currentlyUpvoted = Boolean(issue.has_upvoted);
    const delta = currentlyUpvoted ? -1 : 1;

    setAllMyIssues((prev) =>
      prev.map((item) =>
        item.id === issue.id
          ? {
              ...item,
              has_upvoted: !currentlyUpvoted,
              upvote_count: Math.max(0, (item.upvote_count || 0) + delta),
            }
          : item
      )
    );

    try {
      await toggleUpvote({ issueId: issue.id, currentlyUpvoted, userId: user.id });
    } catch (err) {
      loadMyIssues();
      showToast(err.message || 'Could not update vote.', 'error');
    }
  };

  const handleWithdraw = async (issue) => {
    if (issue.status !== 'Submitted') return;
    if (!window.confirm(`Withdraw "${issue.title}"? This action cannot be undone.`)) return;

    setDeletingId(issue.id);
    try {
      await deleteIssue(issue.id);
      setAllMyIssues((prev) => prev.filter((i) => i.id !== issue.id));
      showToast('Issue withdrawn.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not withdraw issue.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">My Issues</h1>
          <p className="text-sm text-slate-500">
            Track status updates and admin responses on issues you submitted.
          </p>
        </div>
        <Link
          to="/submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Issue
        </Link>
      </div>

      {/* Personal Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Total Submitted</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Pending</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-600">{stats.pending}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600">{stats.resolved}</p>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {['All', ...ISSUE_STATUSES].map((s) => {
          const active = statusFilter === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {s}
            </button>
          );
        })}
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
            >
              <div className="h-5 w-1/3 rounded bg-slate-200" />
              <div className="h-5 w-2/3 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : visibleIssues.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={statusFilter === 'All' ? 'No issues submitted yet' : `No ${statusFilter} issues`}
          description={
            statusFilter === 'All'
              ? 'When you raise a campus issue, it will appear here so you can follow its progress.'
              : 'Try selecting a different status filter above.'
          }
          actionLabel={statusFilter === 'All' ? 'Raise Your First Issue' : 'Show All My Issues'}
          actionTo={statusFilter === 'All' ? '/submit' : undefined}
          onAction={statusFilter === 'All' ? undefined : () => setStatusFilter('All')}
        />
      ) : (
        <div className="space-y-4">
          {visibleIssues.map((issue) => (
            <div key={issue.id} className="space-y-1.5">
              <IssueCard
                issue={issue}
                showOwnerAnonTag
                onToggleUpvote={handleToggleUpvote}
              />
              {issue.status === 'Submitted' && (
                <div className="flex justify-end px-1">
                  <button
                    type="button"
                    disabled={deletingId === issue.id}
                    onClick={() => handleWithdraw(issue)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {deletingId === issue.id ? 'Withdrawing...' : 'Withdraw submission'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

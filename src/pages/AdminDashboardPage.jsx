import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Inbox,
  Clock3,
  CheckCircle2,
  BarChart3,
  Search,
  ExternalLink,
  Pencil,
  Trash2,
  X,
  ThumbsUp,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  computeIssueStats,
  deleteIssue,
  fetchIssues,
  updateIssueStatus,
} from '../services/issueService';
import { ISSUE_CATEGORIES, ISSUE_STATUSES } from '../constants/issues';
import StatusBadge from '../components/StatusBadge';
import CategoryBadge from '../components/CategoryBadge';
import EmptyState from '../components/EmptyState';
import { formatRelativeTime } from '../utils/formatters';

export default function AdminDashboardPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [allIssues, setAllIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sort, setSort] = useState('latest');
  const [updatingId, setUpdatingId] = useState(null);

  // Modal state for editing status + official admin note
  const [editingIssue, setEditingIssue] = useState(null);
  const [modalStatus, setModalStatus] = useState('Submitted');
  const [modalNote, setModalNote] = useState('');
  const [savingModal, setSavingModal] = useState(false);

  const loadAllIssues = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchIssues({
        sort: 'latest',
        userId: user?.id,
        isAdmin,
      });
      setAllIssues(data);
    } catch (err) {
      showToast(err.message || 'Failed to load issues for dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, isAdmin, showToast]);

  useEffect(() => {
    loadAllIssues();
  }, [loadAllIssues]);

  const stats = useMemo(() => computeIssueStats(allIssues), [allIssues]);

  const filteredIssues = useMemo(() => {
    let list = [...allIssues];

    if (categoryFilter !== 'All') {
      list = list.filter((i) => i.category === categoryFilter);
    }
    if (statusFilter === 'Pending') {
      list = list.filter((i) => i.status !== 'Resolved');
    } else if (statusFilter !== 'All') {
      list = list.filter((i) => i.status === statusFilter);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          (i.author_name || '').toLowerCase().includes(q) ||
          (i.author_email || '').toLowerCase().includes(q)
      );
    }

    if (sort === 'most_upvoted') {
      list.sort(
        (a, b) =>
          (b.upvote_count || 0) - (a.upvote_count || 0) ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } else {
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }

    return list;
  }, [allIssues, categoryFilter, statusFilter, search, sort]);

  const handleQuickStatusChange = async (issue, newStatus) => {
    if (issue.status === newStatus) return;
    setUpdatingId(issue.id);
    const previousStatus = issue.status;

    setAllIssues((prev) =>
      prev.map((item) => (item.id === issue.id ? { ...item, status: newStatus } : item))
    );

    try {
      await updateIssueStatus({ issueId: issue.id, status: newStatus });
      showToast(`Moved issue to "${newStatus}".`, 'success');
    } catch (err) {
      setAllIssues((prev) =>
        prev.map((item) => (item.id === issue.id ? { ...item, status: previousStatus } : item))
      );
      showToast(err.message || 'Failed to update status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const openManageModal = (issue) => {
    setEditingIssue(issue);
    setModalStatus(issue.status);
    setModalNote(issue.admin_note || '');
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!editingIssue) return;
    setSavingModal(true);
    try {
      await updateIssueStatus({
        issueId: editingIssue.id,
        status: modalStatus,
        adminNote: modalNote,
      });
      setAllIssues((prev) =>
        prev.map((item) =>
          item.id === editingIssue.id
            ? {
                ...item,
                status: modalStatus,
                admin_note: modalNote.trim() || null,
                updated_at: new Date().toISOString(),
              }
            : item
        )
      );
      showToast('Issue updated successfully.', 'success');
      setEditingIssue(null);
    } catch (err) {
      showToast(err.message || 'Failed to save changes.', 'error');
    } finally {
      setSavingModal(false);
    }
  };

  const handleDelete = async (issue) => {
    if (!window.confirm(`Permanently delete "${issue.title}"?`)) return;
    setUpdatingId(issue.id);
    try {
      await deleteIssue(issue.id);
      setAllIssues((prev) => prev.filter((i) => i.id !== issue.id));
      if (editingIssue?.id === issue.id) setEditingIssue(null);
      showToast('Issue deleted.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to delete issue.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const topCategories = Object.entries(stats.byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 mb-2">
            <ShieldCheck className="h-3.5 w-3.5" />
            Administration Console
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Campus Issue Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Monitor incoming student reports, prioritize by upvotes, and publish status updates.
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('All')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm hover:border-brand-200 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Issues</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Inbox className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">{stats.total}</p>
          <p className="mt-1 text-[11px] text-slate-400">Across all categories</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Pending')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm hover:border-amber-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pending Issues</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-amber-600">{stats.pending}</p>
          <p className="mt-1 text-[11px] text-slate-500 truncate">
            {stats.submitted} new · {stats.underReview} review · {stats.inProgress} active
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Resolved')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm hover:border-emerald-300 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Resolved Issues</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-600">
            {stats.resolved}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Completed &amp; closed</p>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Resolution Rate</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <BarChart3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-brand-700">
            {stats.resolutionRate}%
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-500"
              style={{ width: `${stats.resolutionRate}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category Distribution Bar */}
      {topCategories.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Top Reported Categories
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {topCategories.map(([cat, count]) => {
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter((prev) => (prev === cat ? 'All' : cat))}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    categoryFilter === cat
                      ? 'border-brand-500 bg-brand-50/60'
                      : 'border-slate-100 bg-slate-50/70 hover:bg-slate-100/70'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span className="truncate">{cat}</span>
                    <span>{count}</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, description, student name, or email..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 sm:flex gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-brand-500 focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">All Pending</option>
            {ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-brand-500 focus:outline-none"
          >
            <option value="All">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort issues"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-brand-500 focus:outline-none"
          >
            <option value="latest">Latest First</option>
            <option value="most_upvoted">Most Upvoted</option>
          </select>
        </div>
      </div>

      {/* Issues List / Table */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading campus issues...
        </div>
      ) : filteredIssues.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No issues match these filters"
          description="Try clearing your search or status filter to view all submissions."
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setCategoryFilter('All');
            setStatusFilter('All');
          }}
        />
      ) : (
        <>
          {/* Mobile Cards View */}
          <div className="space-y-3 md:hidden">
            {filteredIssues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CategoryBadge category={issue.category} />
                    <StatusBadge status={issue.status} />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    <ThumbsUp className="h-3 w-3" />
                    {issue.upvote_count || 0}
                  </span>
                </div>

                <div>
                  <Link
                    to={`/issues/${issue.id}`}
                    className="text-sm font-bold text-slate-900 hover:text-brand-600"
                  >
                    {issue.title}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {issue.author_name}
                    {issue.is_anonymous ? ' (Anon to public)' : ''} ·{' '}
                    {formatRelativeTime(issue.created_at)}
                  </p>
                </div>

                {issue.admin_note && (
                  <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-900">
                    <strong>Note:</strong> {issue.admin_note}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <select
                    aria-label={`Change status for ${issue.title}`}
                    value={issue.status}
                    disabled={updatingId === issue.id}
                    onChange={(e) => handleQuickStatusChange(issue, e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    {ISSUE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => openManageModal(issue)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Note
                  </button>

                  <Link
                    to={`/issues/${issue.id}`}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    title="View full issue"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4">Issue</th>
                    <th className="py-3.5 px-3">Category</th>
                    <th className="py-3.5 px-3">Reporter</th>
                    <th className="py-3.5 px-3 text-center">Votes</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredIssues.map((issue) => (
                    <tr key={issue.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 max-w-xs lg:max-w-md">
                        <Link
                          to={`/issues/${issue.id}`}
                          className="font-semibold text-slate-900 hover:text-brand-600 line-clamp-1"
                        >
                          {issue.title}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                          <span>{formatRelativeTime(issue.created_at)}</span>
                          {issue.admin_note && (
                            <span className="truncate text-brand-600 font-medium max-w-[220px]">
                              · Note: {issue.admin_note}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <CategoryBadge category={issue.category} />
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <span>{issue.author_name}</span>
                          {issue.is_anonymous && (
                            <span
                              title="Anonymous to public feed"
                              className="inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500"
                            >
                              <EyeOff className="h-3 w-3 mr-0.5" />
                              Anon
                            </span>
                          )}
                        </div>
                        {issue.author_email && (
                          <p className="text-[11px] text-slate-400 truncate max-w-[160px]">
                            {issue.author_email}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
                          <ThumbsUp className="h-3 w-3 text-brand-600" />
                          {issue.upvote_count || 0}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${issue.title}`}
                          value={issue.status}
                          disabled={updatingId === issue.id}
                          onChange={(e) => handleQuickStatusChange(issue, e.target.value)}
                          className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-brand-500 focus:outline-none"
                        >
                          {ISSUE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openManageModal(issue)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Manage
                          </button>
                          <Link
                            to={`/issues/${issue.id}`}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                            title="Open issue thread"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={updatingId === issue.id}
                            onClick={() => handleDelete(issue)}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete issue"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Manage Issue Modal */}
      {editingIssue && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <CategoryBadge category={editingIssue.category} />
                  <StatusBadge status={editingIssue.status} />
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {editingIssue.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingIssue(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100 whitespace-pre-line">
              {editingIssue.description}
            </p>

            {editingIssue.image_url && (
              <img
                src={editingIssue.image_url}
                alt={editingIssue.title}
                className="w-full max-h-48 object-cover rounded-xl border border-slate-200"
              />
            )}

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
                  Status
                </label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-brand-500 focus:bg-white focus:outline-none"
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
                  Official Admin Note / Resolution Update
                </label>
                <textarea
                  rows={3}
                  value={modalNote}
                  onChange={(e) => setModalNote(e.target.value)}
                  placeholder="Provide an official update or resolution details for students..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => handleDelete(editingIssue)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Issue
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingIssue(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingModal}
                    className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    {savingModal ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

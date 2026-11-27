import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Flame, Clock, SlidersHorizontal, Megaphone } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { fetchIssues, toggleUpvote } from '../services/issueService';
import { ISSUE_CATEGORIES, ISSUE_STATUSES, SORT_OPTIONS } from '../constants/issues';
import IssueCard from '../components/IssueCard';
import EmptyState from '../components/EmptyState';

export default function FeedPage() {
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [sort, setSort] = useState('latest');
  const [upvotingIds, setUpvotingIds] = useState(new Set());

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchIssues({
        search: debouncedSearch,
        category,
        status,
        sort,
        userId: user?.id,
        isAdmin,
      });
      setIssues(data);
    } catch (err) {
      showToast(err.message || 'Could not load campus issues.', 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, category, status, sort, user?.id, isAdmin, showToast]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const handleToggleUpvote = async (issue) => {
    if (!user?.id || upvotingIds.has(issue.id)) return;

    const currentlyUpvoted = Boolean(issue.has_upvoted);
    const delta = currentlyUpvoted ? -1 : 1;

    setUpvotingIds((prev) => new Set(prev).add(issue.id));
    setIssues((prev) =>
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
      await toggleUpvote({
        issueId: issue.id,
        currentlyUpvoted,
        userId: user.id,
      });
    } catch (err) {
      // Rollback optimistic change on failure
      setIssues((prev) =>
        prev.map((item) =>
          item.id === issue.id
            ? {
                ...item,
                has_upvoted: currentlyUpvoted,
                upvote_count: Math.max(0, (item.upvote_count || 0) - delta),
              }
            : item
        )
      );
      showToast(err.message || 'Could not update vote.', 'error');
    } finally {
      setUpvotingIds((prev) => {
        const next = new Set(prev);
        next.delete(issue.id);
        return next;
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-600 to-indigo-700 p-5 sm:p-6 text-white shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">Campus Issue Feed</h1>
          <p className="mt-1 text-xs sm:text-sm text-brand-100">
            Browse student-reported issues, vote &ldquo;Me too&rdquo; to boost priority, and track progress.
          </p>
        </div>
        <Link
          to="/submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand-700 shadow-sm hover:bg-brand-50 transition-colors shrink-0"
        >
          <Plus className="h-4 w-4" />
          Raise an Issue
        </Link>
      </div>

      {/* Search, Status & Sort Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search issues by title, keyword, or location..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Filter by status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full sm:w-40 appearance-none rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-8 py-2.5 text-xs sm:text-sm font-medium text-slate-700 focus:border-brand-500 focus:bg-white focus:outline-none"
              >
                <option value="All">All Statuses</option>
                {ISSUE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 shrink-0">
              {SORT_OPTIONS.map((opt) => {
                const Icon = opt.value === 'most_upvoted' ? Flame : Clock;
                const active = sort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSort(opt.value)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-white text-brand-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden xs:inline sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {['All', ...ISSUE_CATEGORIES].map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      {!loading && (
        <div className="flex items-center justify-between text-xs font-medium text-slate-500 px-1">
          <span>
            Showing <strong className="text-slate-800">{issues.length}</strong>{' '}
            {issues.length === 1 ? 'issue' : 'issues'}
            {category !== 'All' ? ` in ${category}` : ''}
          </span>
          {(search || category !== 'All' || status !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
                setStatus('All');
              }}
              className="text-brand-600 hover:text-brand-700 font-semibold"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Feed List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 animate-pulse"
            >
              <div className="flex gap-2">
                <div className="h-5 w-20 rounded-md bg-slate-200" />
                <div className="h-5 w-24 rounded-full bg-slate-200" />
              </div>
              <div className="h-5 w-3/4 rounded bg-slate-200" />
              <div className="h-4 w-full rounded bg-slate-100" />
              <div className="h-4 w-2/3 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : issues.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No matching issues found"
          description={
            search || category !== 'All' || status !== 'All'
              ? 'Try adjusting your search keywords or filters to see more campus issues.'
              : 'Be the first student to raise an issue and help improve the campus!'
          }
          actionLabel={
            search || category !== 'All' || status !== 'All' ? 'Reset Filters' : 'Raise an Issue'
          }
          onAction={
            search || category !== 'All' || status !== 'All'
              ? () => {
                  setSearch('');
                  setCategory('All');
                  setStatus('All');
                }
              : undefined
          }
          actionTo={
            search || category !== 'All' || status !== 'All' ? undefined : '/submit'
          }
        />
      ) : (
        <div className="space-y-4">
          {issues.map((issue) => (
            <IssueCard
              key={issue.id}
              issue={issue}
              upvoting={upvotingIds.has(issue.id)}
              onToggleUpvote={handleToggleUpvote}
            />
          ))}
        </div>
      )}
    </div>
  );
}

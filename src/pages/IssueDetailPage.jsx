import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  EyeOff,
  MessageSquare,
  Send,
  ShieldCheck,
  Check,
  Clock,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  addComment,
  fetchComments,
  fetchIssueById,
  toggleUpvote,
  updateIssueStatus,
} from '../services/issueService';
import { ISSUE_STATUSES } from '../constants/issues';
import StatusBadge from '../components/StatusBadge';
import CategoryBadge from '../components/CategoryBadge';
import UpvoteButton from '../components/UpvoteButton';
import { formatFullDate, formatRelativeTime } from '../utils/formatters';

export default function IssueDetailPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [issue, setIssue] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [upvoting, setUpvoting] = useState(false);

  // Admin quick controls
  const [adminStatus, setAdminStatus] = useState('Submitted');
  const [adminNote, setAdminNote] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [issueData, commentData] = await Promise.all([
        fetchIssueById(id, { userId: user?.id, isAdmin }),
        fetchComments(id, { userId: user?.id, isAdmin }),
      ]);
      setIssue(issueData);
      setComments(commentData);
      setAdminStatus(issueData.status);
      setAdminNote(issueData.admin_note || '');
    } catch (err) {
      showToast(err.message || 'Could not load issue details.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, user?.id, isAdmin, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpvote = async () => {
    if (!issue || !user?.id || upvoting) return;
    const currentlyUpvoted = Boolean(issue.has_upvoted);
    const delta = currentlyUpvoted ? -1 : 1;

    setUpvoting(true);
    setIssue((prev) => ({
      ...prev,
      has_upvoted: !currentlyUpvoted,
      upvote_count: Math.max(0, (prev.upvote_count || 0) + delta),
    }));

    try {
      await toggleUpvote({ issueId: issue.id, currentlyUpvoted, userId: user.id });
    } catch (err) {
      setIssue((prev) => ({
        ...prev,
        has_upvoted: currentlyUpvoted,
        upvote_count: Math.max(0, (prev.upvote_count || 0) - delta),
      }));
      showToast(err.message || 'Could not update vote.', 'error');
    } finally {
      setUpvoting(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !user?.id) return;

    setPostingComment(true);
    try {
      await addComment({
        issueId: issue.id,
        content: commentText.trim(),
        userId: user.id,
        isAdmin,
      });
      setCommentText('');
      const refreshed = await fetchComments(issue.id, { userId: user.id, isAdmin });
      setComments(refreshed);
      setIssue((prev) => ({ ...prev, comment_count: refreshed.length }));
      showToast('Comment posted.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to post comment.', 'error');
    } finally {
      setPostingComment(false);
    }
  };

  const handleAdminUpdate = async (e) => {
    e.preventDefault();
    setSavingAdmin(true);
    try {
      await updateIssueStatus({
        issueId: issue.id,
        status: adminStatus,
        adminNote,
      });
      setIssue((prev) => ({
        ...prev,
        status: adminStatus,
        admin_note: adminNote.trim() || null,
        updated_at: new Date().toISOString(),
      }));
      showToast(`Status updated to "${adminStatus}".`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update issue status.', 'error');
    } finally {
      setSavingAdmin(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-6 w-28 rounded bg-slate-200 animate-pulse" />
        <div className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4 animate-pulse">
          <div className="h-6 w-1/3 rounded bg-slate-200" />
          <div className="h-8 w-3/4 rounded bg-slate-200" />
          <div className="h-24 w-full rounded bg-slate-100" />
        </div>
      </div>
    );
  }

  if (!issue) {
    return (
      <div className="mx-auto max-w-2xl text-center py-12">
        <p className="text-lg font-bold text-slate-900">Issue not found</p>
        <Link to="/" className="mt-3 inline-block text-sm font-semibold text-brand-600">
          Return to Campus Feed
        </Link>
      </div>
    );
  }

  const currentStageIndex = ISSUE_STATUSES.indexOf(issue.status);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Feed
        </Link>
        {isAdmin && (
          <Link
            to="/admin"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            Open Admin Dashboard &rarr;
          </Link>
        )}
      </div>

      {/* Main Issue Card */}
      <article className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={issue.category} />
            <StatusBadge status={issue.status} size="md" />
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            {formatFullDate(issue.created_at)}
          </span>
        </div>

        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
            {issue.title}
          </h1>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            {issue.is_anonymous && !issue.is_owner && !isAdmin ? (
              <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                Posted by Anonymous Student
              </span>
            ) : (
              <span>
                Posted by <strong className="text-slate-700">{issue.author_name}</strong>
                {issue.is_anonymous ? ' (Anonymous to public)' : ''}
                {isAdmin && issue.author_email ? ` · ${issue.author_email}` : ''}
              </span>
            )}
          </div>
        </div>

        {/* Status Progress Stepper */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 sm:p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">
            Resolution Progress
          </p>
          <div className="grid grid-cols-4 gap-2">
            {ISSUE_STATUSES.map((stage, idx) => {
              const completed = idx <= currentStageIndex;
              const isCurrent = idx === currentStageIndex;
              return (
                <div key={stage} className="flex flex-col items-center text-center">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                      completed
                        ? isCurrent && stage !== 'Resolved'
                          ? 'bg-brand-600 text-white ring-4 ring-brand-100'
                          : 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </div>
                  <span
                    className={`mt-1.5 text-[10px] sm:text-xs font-semibold leading-tight ${
                      completed ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {stage}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
          {issue.description}
        </p>

        {issue.image_url && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <a href={issue.image_url} target="_blank" rel="noreferrer">
              <img
                src={issue.image_url}
                alt={issue.title}
                className="w-full max-h-[420px] object-contain bg-slate-900/5"
              />
            </a>
          </div>
        )}

        {issue.admin_note && (
          <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-brand-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-brand-800">
                Official Administration Note
              </p>
              <p className="mt-1 text-sm text-brand-950 leading-relaxed">{issue.admin_note}</p>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <UpvoteButton
            count={issue.upvote_count || 0}
            upvoted={Boolean(issue.has_upvoted)}
            disabled={upvoting}
            onToggle={handleUpvote}
          />
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-500">
            <MessageSquare className="h-4 w-4" />
            {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
          </span>
        </div>
      </article>

      {/* Admin Management Panel (inline for admins) */}
      {isAdmin && (
        <section className="rounded-3xl border border-brand-200 bg-brand-50/40 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-bold text-slate-900">Admin Controls</h2>
          </div>
          <form onSubmit={handleAdminUpdate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Update Status
                </label>
                <select
                  value={adminStatus}
                  onChange={(e) => setAdminStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Official Note / Resolution Summary (visible to students)
              </label>
              <textarea
                rows={2}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Share an official status update or action taken..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingAdmin}
                className="rounded-xl bg-brand-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {savingAdmin ? 'Saving...' : 'Save Status & Note'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Comments Section */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 shadow-sm space-y-5">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">
          Discussion ({comments.length})
        </h2>

        {comments.length === 0 ? (
          <p className="text-sm text-slate-500 py-2">
            No comments yet. Share extra context or ask a question below.
          </p>
        ) : (
          <div className="space-y-3">
            {comments.map((c) => (
              <div
                key={c.id}
                className={`rounded-2xl p-4 ${
                  c.is_official
                    ? 'bg-brand-50/70 border border-brand-200'
                    : 'bg-slate-50 border border-slate-200/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {c.author_name}
                      {c.is_owner ? ' (You)' : ''}
                    </span>
                    {c.is_official && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <ShieldCheck className="h-3 w-3" />
                        Official Admin
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {formatRelativeTime(c.created_at)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {c.content}
                </p>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddComment} className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="comment-input" className="text-xs font-semibold text-slate-600">
              {isAdmin ? 'Post an official admin comment' : 'Add a comment'}
            </label>
            {isAdmin && (
              <span className="text-[11px] font-semibold text-brand-600">
                Badged as Official Admin
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              id="comment-input"
              type="text"
              maxLength={1500}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a helpful comment or update..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            <button
              type="submit"
              disabled={postingComment || !commentText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 transition-colors disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{postingComment ? 'Posting...' : 'Post'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

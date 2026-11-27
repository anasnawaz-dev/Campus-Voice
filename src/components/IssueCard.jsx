import { Link } from 'react-router-dom';
import { MessageSquare, EyeOff, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import StatusBadge from './StatusBadge';
import CategoryBadge from './CategoryBadge';
import UpvoteButton from './UpvoteButton';
import { formatRelativeTime } from '../utils/formatters';

export default function IssueCard({ issue, onToggleUpvote, upvoting = false, showOwnerAnonTag = false }) {
  return (
    <article className="group relative rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-sm transition-all hover:border-brand-200 hover:shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={issue.category} />
          <StatusBadge status={issue.status} />
          {showOwnerAnonTag && issue.is_anonymous && (
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              <EyeOff className="h-3 w-3" />
              Posted Anonymously
            </span>
          )}
        </div>
        <span className="text-xs text-slate-400 font-medium">
          {formatRelativeTime(issue.created_at)}
        </span>
      </div>

      <Link to={`/issues/${issue.id}`} className="block focus:outline-none">
        <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-brand-700 transition-colors leading-snug">
          {issue.title}
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
          {issue.description}
        </p>

        {issue.image_url && (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 max-h-52">
            <img
              src={issue.image_url}
              alt={issue.title}
              loading="lazy"
              className="w-full h-44 object-cover transition-transform duration-300 group-hover:scale-[1.01]"
            />
          </div>
        )}

        {issue.admin_note && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-brand-50/70 border border-brand-100 px-3 py-2 text-xs text-brand-900">
            <ShieldCheck className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />
            <p className="line-clamp-2">
              <span className="font-semibold">Admin Update:</span> {issue.admin_note}
            </p>
          </div>
        )}
      </Link>

      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
          {issue.is_anonymous && !issue.is_owner ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
              <EyeOff className="h-3.5 w-3.5 text-slate-400" />
              Anonymous Student
            </span>
          ) : (
            <span className="truncate font-medium text-slate-600">
              {issue.author_name}
              {issue.is_owner ? ' (You)' : ''}
            </span>
          )}
          {issue.image_url && (
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
              <ImageIcon className="h-3.5 w-3.5" />
              Photo
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={`/issues/${issue.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{issue.comment_count || 0}</span>
          </Link>
          <UpvoteButton
            compact
            count={issue.upvote_count || 0}
            upvoted={Boolean(issue.has_upvoted)}
            disabled={upvoting}
            onToggle={() => onToggleUpvote?.(issue)}
          />
        </div>
      </div>
    </article>
  );
}

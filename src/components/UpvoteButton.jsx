import { ThumbsUp } from 'lucide-react';

export default function UpvoteButton({ count = 0, upvoted = false, onToggle, disabled = false, compact = false }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle?.();
      }}
      disabled={disabled}
      aria-pressed={upvoted}
      aria-label={upvoted ? `Remove Me too vote (${count})` : `Vote Me too (${count})`}
      className={`inline-flex items-center gap-1.5 rounded-xl font-semibold transition-all active:scale-95 disabled:opacity-60 ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm'
      } ${
        upvoted
          ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/20 hover:bg-brand-700'
          : 'bg-slate-100 text-slate-700 hover:bg-brand-50 hover:text-brand-700 border border-slate-200'
      }`}
    >
      <ThumbsUp className={`h-3.5 w-3.5 ${upvoted ? 'fill-current' : ''}`} />
      <span>Me too</span>
      <span
        className={`ml-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
          upvoted ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
        }`}
      >
        {count}
      </span>
    </button>
  );
}

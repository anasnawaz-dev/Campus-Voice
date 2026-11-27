import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Upload, X, EyeOff, Send, ImagePlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { createIssue } from '../services/issueService';
import {
  ALLOWED_IMAGE_TYPES,
  ISSUE_CATEGORIES,
  MAX_IMAGE_SIZE_BYTES,
} from '../constants/issues';

export default function SubmitIssuePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setErrorMsg('Unsupported image type. Please upload JPG, PNG, WebP, or GIF.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setErrorMsg('Image exceeds 5 MB limit. Please choose a smaller photo.');
      return;
    }

    setErrorMsg('');
    setImageFile(file);
    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();

    if (trimmedTitle.length < 5) {
      setErrorMsg('Please provide a clear title (at least 5 characters).');
      return;
    }
    if (trimmedDesc.length < 10) {
      setErrorMsg('Please describe the issue in detail (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createIssue({
        title: trimmedTitle,
        description: trimmedDesc,
        category,
        isAnonymous,
        imageFile,
        userId: user.id,
      });

      showToast('Issue submitted! Campus admins can now review it.', 'success');
      navigate(created?.id ? `/issues/${created.id}` : '/my-issues');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit issue. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Feed
        </Link>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm">
        <div className="mb-6">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">Raise a Campus Issue</h1>
          <p className="mt-1 text-sm text-slate-500">
            Share clear details so the university administration can resolve it faster.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Title */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="issue-title" className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Issue Title *
              </label>
              <span className="text-[11px] text-slate-400">{title.length}/150</span>
            </div>
            <input
              id="issue-title"
              type="text"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Broken streetlights along Girls Hostel Walkway"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-2">
              Category *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ISSUE_CATEGORIES.map((cat) => {
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold text-left transition-all ${
                      selected
                        ? 'border-brand-600 bg-brand-50 text-brand-700 ring-2 ring-brand-500/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="issue-desc" className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Description *
              </label>
              <span className="text-[11px] text-slate-400">{description.length}/3000</span>
            </div>
            <textarea
              id="issue-desc"
              required
              rows={5}
              maxLength={3000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include exact building/floor/room, when the problem started, and how it affects students..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          {/* Optional Image Upload */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
              Photo Evidence <span className="font-normal text-slate-400 normal-case">(optional, max 5 MB)</span>
            </label>

            {imagePreview ? (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                <img
                  src={imagePreview}
                  alt="Selected preview"
                  className="w-full max-h-64 object-cover"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
                >
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center hover:border-brand-400 hover:bg-brand-50/30 transition-colors">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm border border-slate-100 mb-2">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                  <Upload className="h-3.5 w-3.5" />
                  Tap to upload a photo
                </span>
                <span className="mt-0.5 text-[11px] text-slate-400">JPG, PNG, WebP or GIF up to 5 MB</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Anonymous Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 text-slate-700">
                <EyeOff className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Submit anonymously</p>
                <p className="text-xs text-slate-500">
                  Your name is hidden from the public feed and other students. You can still track
                  updates in My Issues.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isAnonymous}
              aria-label="Submit anonymously"
              onClick={() => setIsAnonymous((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 ${
                isAnonymous ? 'bg-brand-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                  isAnonymous ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-medium text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/20 hover:bg-brand-700 transition-all disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Submitting Issue...' : 'Submit Issue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

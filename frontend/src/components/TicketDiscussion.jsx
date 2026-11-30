import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, MessageCircle, Send, ThumbsUp } from 'lucide-react';
import {
  fetchComplaintDiscussion,
  getVoterId,
  postComplaintComment,
  toggleComplaintUpvote,
} from '../utils/api.js';
import { formatTimestamp } from '../utils/uiConstants.js';

export default function TicketDiscussion({ complaintId, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [discussion, setDiscussion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [commentText, setCommentText] = useState('');
  const [voterId] = useState(getVoterId);

  const loadDiscussion = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchComplaintDiscussion(complaintId, voterId);
      setDiscussion(data);
    } catch (err) {
      setError(err.message || 'Unable to load public discussion.');
    } finally {
      setLoading(false);
    }
  }, [complaintId, voterId]);

  useEffect(() => {
    if (defaultOpen) {
      setOpen(true);
    }
  }, [defaultOpen]);

  useEffect(() => {
    if (open && !discussion && !loading) {
      loadDiscussion();
    }
  }, [open, discussion, loading, loadDiscussion]);

  const handleToggleUpvote = async () => {
    if (!discussion || busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await toggleComplaintUpvote(
        complaintId,
        Boolean(discussion.has_upvoted),
        voterId,
      );
      setDiscussion((prev) => (prev ? { ...prev, ...updated } : prev));
    } catch (err) {
      setError(err.message || 'Unable to update upvote.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitComment = async (event) => {
    event.preventDefault();
    const message = commentText.trim();
    if (!discussion || !message || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await postComplaintComment(complaintId, message);
      setDiscussion((prev) =>
        prev
          ? {
              ...prev,
              comments: [res.comment, ...(prev.comments || [])],
              comment_count: res.comment_count,
            }
          : prev,
      );
      setCommentText('');
    } catch (err) {
      setError(err.message || 'Unable to post comment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pt-1 border-t border-slate-100">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-slate-50 hover:bg-orange-50/70 border border-slate-200 text-xs font-bold text-slate-800 transition"
      >
        <span className="inline-flex items-center gap-2">
          <MessageCircle className="w-3.5 h-3.5 text-civic-saffron" />
          <span>Public Discussion & Neighbour Upvotes</span>
          {discussion && (
            <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-mono text-[11px] text-slate-700">
              {discussion.upvote_count} upvotes · {discussion.comment_count} comments
            </span>
          )}
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>

      {open && (
        <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={!discussion || busy}
              aria-pressed={Boolean(discussion?.has_upvoted)}
              onClick={handleToggleUpvote}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl border text-xs font-extrabold transition ${
                discussion?.has_upvoted
                  ? 'bg-orange-50 border-orange-400 text-orange-900'
                  : 'bg-white border-slate-300 text-slate-800 hover:border-orange-300'
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>{discussion?.has_upvoted ? 'Supported' : 'Add your voice'}</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[11px]">
                {discussion?.upvote_count ?? '—'}
              </span>
            </button>

            <span className="text-[11px] text-slate-500">
              One upvote per browser · Comments posted as “Neighbour”
            </span>
          </div>

          <form onSubmit={handleSubmitComment} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={500}
              disabled={!discussion || loading || busy}
              placeholder="Share street impact or latest update…"
              aria-label="Add a public neighbour comment"
              className="flex-1 min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-civic-saffron"
            />
            <button
              type="submit"
              disabled={!discussion || !commentText.trim() || busy}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[38px] rounded-xl bg-civic-navy hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold shrink-0"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Post
            </button>
          </form>

          {error && (
            <p role="alert" className="text-xs font-semibold text-red-800">
              {error}
            </p>
          )}

          {loading ? (
            <p className="text-xs text-slate-500 py-1">Loading discussion…</p>
          ) : discussion?.comments?.length ? (
            <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {discussion.comments.map((c) => (
                <li
                  key={c.id}
                  className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <strong className="text-slate-800">{c.author}</strong>
                    <span>{formatTimestamp(c.created_at)}</span>
                  </div>
                  <p dir="auto" className="text-slate-800 leading-relaxed">
                    {c.message}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">
              No neighbour comments yet. Start the discussion.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

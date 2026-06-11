'use client';

import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/Toast';

const panel = 'rounded-2xl border border-[rgba(24,34,39,0.12)] bg-white/85 shadow-soft backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:shadow-none';
const heading = 'text-[20px] font-extrabold tracking-[-0.02em]';

const ratingStars = (rating: number) => {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={`w-4 h-4 ${star <= rating ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
};

const statusBadge = (isFeatured: boolean) => {
  if (isFeatured) {
    return <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">Featured</span>;
  }
  return <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">Visible</span>;
};

export default function AdminReviews() {
  const toast = useToast();
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'featured'>('all');
  const [selectedReview, setSelectedReview] = useState<any>(null);
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('customer_reviews')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReviews(data || []);
    } catch (err: any) {
      console.error('Error fetching reviews:', err);
      toast.error('Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const filtered = useMemo(() => {
    if (filter === 'featured') return reviews.filter(r => r.is_featured);
    return reviews;
  }, [reviews, filter]);

  const stats = useMemo(() => {
    const total = reviews.length;
    const featured = reviews.filter(r => r.is_featured).length;
    const avgRating = total > 0 ? (reviews.reduce((sum, r) => sum + r.rating, 0) / total).toFixed(1) : '0.0';
    return { total, featured, avgRating };
  }, [reviews]);

  const toggleFeatured = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('customer_reviews')
        .update({ 
          is_featured: !currentStatus, 
          is_approved: !currentStatus ? true : undefined,
          updated_at: new Date().toISOString() 
        })
        .eq('id', id);

      if (error) throw error;
      toast.success(currentStatus ? 'Removed from featured' : 'Added to featured');
      fetchReviews();
    } catch (err: any) {
      toast.error('Failed to update review');
    }
  };

  const deleteReview = async (id: string) => {
    if (!confirm('Are you sure you want to delete this review?')) return;
    
    try {
      const { error } = await supabase
        .from('customer_reviews')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Review deleted');
      setSelectedReview(null);
      fetchReviews();
    } catch (err: any) {
      toast.error('Failed to delete review');
    }
  };

  const submitReply = async () => {
    if (!selectedReview || !replyText.trim()) return;
    
    setSaving(true);
    try {
      const { error } = await supabase
        .from('customer_reviews')
        .update({ 
          admin_reply: replyText.trim(),
          replied_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedReview.id);

      if (error) throw error;
      toast.success('Reply saved');
      setReplyText('');
      fetchReviews();
      setSelectedReview(null);
    } catch (err: any) {
      toast.error('Failed to save reply');
    } finally {
      setSaving(false);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-10 w-10 border-[3px] border-[#1f7668] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">Customer Feedback</p>
          <h2 className={heading}>Reviews Management</h2>
        </div>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className={`${panel} p-4`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Reviews</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-white">{stats.total}</p>
        </div>
        <div className={`${panel} p-4`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Avg Rating</p>
          <p className="text-2xl font-bold text-amber-500">{stats.avgRating} ★</p>
        </div>
        <div className={`${panel} p-4`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Featured</p>
          <p className="text-2xl font-bold text-amber-600">{stats.featured}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 flex-wrap">
        {(['all', 'featured'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              filter === f
                ? 'bg-[#1f7668] text-white'
                : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10'
            }`}
          >
            {f === 'all' ? 'All Reviews' : 'Featured'}
            <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-xs bg-white/20">
              {f === 'all' ? stats.total : stats.featured}
            </span>
          </button>
        ))}
      </div>

      {/* Reviews List */}
      {filtered.length === 0 ? (
        <div className={`${panel} p-12 text-center`}>
          <span className="material-symbols-outlined text-6xl text-slate-300 dark:text-slate-600 mb-4">rate_review</span>
          <h3 className="text-lg font-bold text-slate-600 dark:text-slate-300 mb-2">No reviews found</h3>
          <p className="text-sm text-slate-500">
            Reviews will appear here when customers submit them
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((review) => (
            <div key={review.id} className={`${panel} p-5`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-full bg-[#1f7668]/10 flex items-center justify-center text-[#1f7668] font-bold">
                      {review.customer_name?.charAt(0)?.toUpperCase() || '?'}
                    </div>
                    <div>
                      <h4 className="font-semibold text-slate-800 dark:text-white">{review.customer_name}</h4>
                      <div className="flex items-center gap-2">
                        {ratingStars(review.rating)}
                        <span className="text-xs text-slate-500">{formatDate(review.created_at)}</span>
                      </div>
                    </div>
                  </div>

                  {review.title && (
                    <h5 className="font-semibold text-slate-700 dark:text-slate-200 mb-1">{review.title}</h5>
                  )}
                  <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">{review.review_text}</p>

                  {review.vehicle_rented && (
                    <p className="text-xs text-slate-500 mb-2">
                      <span className="font-semibold">Vehicle:</span> {review.vehicle_rented}
                    </p>
                  )}

                  {review.admin_reply && (
                    <div className="mt-3 p-3 rounded-lg bg-slate-50 dark:bg-white/5 border-l-4 border-[#1f7668]">
                      <p className="text-xs font-semibold text-[#1f7668] mb-1">Admin Reply</p>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{review.admin_reply}</p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2">
                  {statusBadge(review.is_featured)}
                  
                  <div className="flex gap-1 mt-2">
                    <button
                      onClick={() => toggleFeatured(review.id, review.is_featured)}
                      className={`p-2 rounded-lg transition ${
                        review.is_featured
                          ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300'
                      }`}
                      title={review.is_featured ? 'Remove from featured' : 'Add to featured'}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {review.is_featured ? 'star' : 'star_outline'}
                      </span>
                    </button>

                    <button
                      onClick={() => { setSelectedReview(review); setReplyText(review.admin_reply || ''); }}
                      className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300 transition"
                      title="Reply"
                    >
                      <span className="material-symbols-outlined text-[18px]">reply</span>
                    </button>

                    <button
                      onClick={() => deleteReview(review.id)}
                      className="p-2 rounded-lg bg-rose-100 text-rose-600 hover:bg-rose-200 transition"
                      title="Delete"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reply Modal */}
      {selectedReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className={`${panel} p-6 w-full max-w-lg`}>
            <h3 className="text-lg font-bold mb-4">Reply to Review</h3>
            
            <div className="mb-4 p-3 rounded-lg bg-slate-50 dark:bg-white/5">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-semibold text-sm">{selectedReview.customer_name}</span>
                {ratingStars(selectedReview.rating)}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{selectedReview.review_text}</p>
            </div>

            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write your reply..."
              rows={4}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-[#1f7668] resize-none"
            />

            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => { setSelectedReview(null); setReplyText(''); }}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                onClick={submitReply}
                disabled={saving || !replyText.trim()}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#1f7668] text-white hover:bg-[#185f54] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Reply'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

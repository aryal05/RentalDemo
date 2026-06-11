'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';

interface Review {
  id: string;
  customer_name: string;
  rating: number;
  title: string;
  review_text: string;
  vehicle_rented: string;
  created_at: string;
  admin_reply?: string;
}

const StarRating = ({ rating, size = 'md' }: { rating: number; size?: 'sm' | 'md' | 'lg' }) => {
  const sizeClass = size === 'sm' ? 'w-3 h-3' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={`${sizeClass} ${star <= rating ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
};

interface ReviewFormProps {
  onClose: () => void;
  onSuccess: () => void;
}

const ReviewForm = ({ onClose, onSuccess }: ReviewFormProps) => {
  const [form, setForm] = useState({
    customer_name: '',
    customer_email: '',
    rating: 5,
    title: '',
    review_text: '',
    vehicle_rented: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customer_name.trim() || !form.review_text.trim()) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from('customer_reviews').insert({
        customer_name: form.customer_name.trim(),
        customer_email: form.customer_email.trim() || null,
        rating: form.rating,
        title: form.title.trim() || null,
        review_text: form.review_text.trim(),
        vehicle_rented: form.vehicle_rented.trim() || null,
        is_approved: true,  // Auto-approve - visible immediately
        is_featured: false
      });

      if (error) throw error;
      onSuccess();
    } catch (err) {
      console.error('Error submitting review:', err);
      alert('Failed to submit review. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#1a2228] rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white">Write a Review</h3>
            <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition">
              <svg className="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Share your experience with us</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Rating */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Your Rating <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setForm({ ...form, rating: star })}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1 transition-transform hover:scale-110"
                >
                  <svg
                    className={`w-8 h-8 transition-colors ${
                      star <= (hoverRating || form.rating) ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'
                    }`}
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                </button>
              ))}
              <span className="ml-2 text-sm text-slate-500 self-center">
                {form.rating === 5 ? 'Excellent!' : form.rating === 4 ? 'Good' : form.rating === 3 ? 'Average' : form.rating === 2 ? 'Below Average' : 'Poor'}
              </span>
            </div>
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Your Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={form.customer_name}
              onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              placeholder="John Doe"
              required
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20"
            />
          </div>

          {/* Email (optional) */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Email <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="email"
              value={form.customer_email}
              onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
              placeholder="your@email.com"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20"
            />
          </div>

          {/* Vehicle Rented (optional) */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Vehicle Rented <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={form.vehicle_rented}
              onChange={(e) => setForm({ ...form, vehicle_rented: e.target.value })}
              placeholder="e.g., Toyota Fortuner"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20"
            />
          </div>

          {/* Review Title (optional) */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Review Title <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Great experience!"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20"
            />
          </div>

          {/* Review Text */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Your Review <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={form.review_text}
              onChange={(e) => setForm({ ...form, review_text: e.target.value })}
              placeholder="Tell us about your experience..."
              rows={4}
              required
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-[#1f7668] focus:ring-2 focus:ring-[#1f7668]/20 resize-none"
            />
          </div>

          {/* Submit */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-50 dark:hover:bg-white/5 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !form.customer_name.trim() || !form.review_text.trim()}
              className="flex-1 py-3 px-4 rounded-xl bg-[#1f7668] text-white font-semibold hover:bg-[#185f54] disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>

          <p className="text-xs text-slate-500 text-center">
            Your review will be visible immediately. Thank you for your feedback!
          </p>
        </form>
      </div>
    </div>
  );
};

export default function CustomerReviews() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fetchReviews = async () => {
    try {
      const { data, error } = await supabase
        .from('customer_reviews')
        .select('*')
        .eq('is_approved', true)
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(6);

      if (error) throw error;
      setReviews(data || []);
    } catch (err) {
      console.error('Error fetching reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleSuccess = () => {
    setShowForm(false);
    setSubmitted(true);
    fetchReviews(); // Refresh reviews to show the new one immediately
    setTimeout(() => setSubmitted(false), 5000);
  };

  const avgRating = reviews.length > 0 
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) 
    : '5.0';

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
  };

  return (
    <section className="py-16 px-6 bg-[#F8F9F7] dark:bg-[#151d22]">
      <div className="max-w-[1200px] mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <p className="text-[#1f7668] dark:text-[#5bbfb5] text-sm font-semibold uppercase tracking-wider mb-2">Testimonials</p>
          <h2 className="text-[#1a2a2f] dark:text-white text-3xl sm:text-4xl font-bold mb-4" style={{ fontFamily: "'Poppins', sans-serif" }}>
            What Our Customers Say
          </h2>
          <div className="flex items-center justify-center gap-2 mb-4">
            <StarRating rating={Math.round(parseFloat(avgRating))} size="lg" />
            <span className="text-xl font-bold text-slate-800 dark:text-white">{avgRating}</span>
            <span className="text-slate-500">({reviews.length} reviews)</span>
          </div>
          <p className="text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Hear from our satisfied customers about their experience with A.S. Mobility's self-drive car rental service in Kathmandu.
          </p>
        </div>

        {/* Success Message */}
        {submitted && (
          <div className="mb-8 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-center">
            <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
              ✓ Thank you for your review! It's now visible on our website.
            </p>
          </div>
        )}

        {/* Reviews Grid */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-10 h-10 border-4 border-[#1f7668] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-500 mb-4">No reviews yet. Be the first to share your experience!</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-10">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="bg-white dark:bg-[#1a2228] rounded-2xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.06)] dark:shadow-none border border-slate-100 dark:border-white/5 transition-all duration-300 hover:shadow-[0_8px_30px_rgba(0,0,0,0.1)] hover:-translate-y-1"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#1f7668] to-[#2a9d8f] flex items-center justify-center text-white font-bold text-lg">
                    {review.customer_name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-800 dark:text-white">{review.customer_name}</h4>
                    <p className="text-xs text-slate-500">{formatDate(review.created_at)}</p>
                  </div>
                </div>

                <StarRating rating={review.rating} />

                {review.title && (
                  <h5 className="font-semibold text-slate-700 dark:text-slate-200 mt-3 mb-1">{review.title}</h5>
                )}
                
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 line-clamp-4">
                  "{review.review_text}"
                </p>

                {review.vehicle_rented && (
                  <p className="text-xs text-[#1f7668] dark:text-[#5bbfb5] mt-3 font-medium">
                    🚗 {review.vehicle_rented}
                  </p>
                )}

                {review.admin_reply && (
                  <div className="mt-4 p-3 rounded-lg bg-slate-50 dark:bg-white/5 border-l-4 border-[#1f7668]">
                    <p className="text-xs font-semibold text-[#1f7668] mb-1">Response from A.S. Mobility</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{review.admin_reply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Write Review Button */}
        <div className="text-center">
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#1f7668] text-white font-semibold text-lg shadow-[0_8px_30px_rgba(31,118,104,0.3)] hover:shadow-[0_12px_40px_rgba(31,118,104,0.4)] hover:-translate-y-1 transition-all duration-300"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            Write a Review
          </button>
        </div>

        {/* Review Form Modal */}
        {showForm && (
          <ReviewForm onClose={() => setShowForm(false)} onSuccess={handleSuccess} />
        )}
      </div>
    </section>
  );
}

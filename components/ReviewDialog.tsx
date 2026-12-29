'use client';

import { useState } from 'react';
import { Loader2, Star } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { submitSessionReview } from '@/lib/actions/session.actions';
import { cn } from '@/lib/utils';

interface ReviewDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    sessionId: string | null;
    mentorName: string;
}

const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

const ReviewDialog = ({ open, onOpenChange, sessionId, mentorName }: ReviewDialogProps) => {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async () => {
        if (!sessionId || rating < 1 || submitting) return;
        setSubmitting(true);
        try {
            const result = await submitSessionReview({ sessionId, rating, comment });
            if (!result.ok) {
                toast.error(result.error);
                return;
            }
            toast.success('Thanks for your feedback!');
            onOpenChange(false);
        } catch {
            toast.error('Unable to save your review. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(next) => { if (!submitting) onOpenChange(next); }}>
            <DialogContent className="max-w-md p-6">
                <DialogHeader>
                    <DialogTitle>How was your session?</DialogTitle>
                    <DialogDescription>
                        Rate your session with {mentorName}. Your feedback helps other learners pick the right mentor.
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-5 flex flex-col gap-5">
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Session rating">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={rating === value}
                                    aria-label={`${value} star${value > 1 ? 's' : ''}`}
                                    onClick={() => setRating(value)}
                                    className="cursor-pointer rounded-md p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/40"
                                >
                                    <Star
                                        className={cn(
                                            'size-8 transition-colors',
                                            value <= rating ? 'fill-cta-gold text-cta-gold' : 'text-border-default'
                                        )}
                                    />
                                </button>
                            ))}
                            <span className="ml-2 text-sm font-medium text-text-secondary">
                                {RATING_LABELS[rating]}
                            </span>
                        </div>
                    </div>

                    <textarea
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        maxLength={500}
                        rows={3}
                        placeholder="Share what went well or what could be better (optional)"
                        className="w-full resize-none rounded-xl border border-border-default bg-surface-raised px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/20"
                    />
                    <div className="-mt-3 text-right text-xs text-text-tertiary">{comment.length}/500</div>

                    <div className="flex items-center justify-end gap-3">
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer rounded-xl px-4 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-sunken disabled:opacity-50"
                        >
                            Skip for now
                        </button>
                        <button
                            type="button"
                            disabled={rating < 1 || submitting}
                            onClick={handleSubmit}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cta px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-cta/90 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {submitting && <Loader2 className="size-4 animate-spin" />}
                            Submit review
                        </button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ReviewDialog;

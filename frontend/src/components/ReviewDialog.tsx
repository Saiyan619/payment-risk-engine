import { useState } from 'react'
import { toast } from 'sonner'
import { getErrorMessage, isConflictError } from '@/api/client'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { useReviewPayment } from '@/hooks/useReviewPayment'
import type { ReviewDecision } from '@/types'

const NOTE_MAX = 500 // the API rejects longer notes

const COPY: Record<ReviewDecision, { title: string; description: string; confirm: string; pending: string; done: string }> = {
  approve: {
    title: 'Approve this payment?',
    description: 'It will be marked as approved and leave the review queue.',
    confirm: 'Approve',
    pending: 'Approving…',
    done: 'Payment approved',
  },
  block: {
    title: 'Block this payment?',
    description: 'It will be marked as blocked and leave the review queue.',
    confirm: 'Block',
    pending: 'Blocking…',
    done: 'Payment blocked',
  },
}

interface ReviewDialogProps {
  paymentId: string
  decision: ReviewDecision | null // null means the dialog is closed
  onClose: () => void
}

export function ReviewDialog({ paymentId, decision, onClose }: ReviewDialogProps) {
  const [note, setNote] = useState('')
  const review = useReviewPayment()

  // Remembers the last decision, so the text doesn't change while the dialog animates closed
  const [shown, setShown] = useState<ReviewDecision>('approve')
  if (decision && decision !== shown) setShown(decision)
  const copy = COPY[shown]

  const close = () => {
    if (review.isPending) return // don't close halfway through a request
    setNote('')
    onClose()
  }

  const submit = () => {
    if (!decision) return
    review.mutate(
      { id: paymentId, decision, note: note.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(copy.done)
          setNote('')
          onClose()
        },
        onError: (error) => {
          if (isConflictError(error)) {
            // someone else reviewed it first; the page refreshes to show what they decided
            toast.warning('Someone else already reviewed this payment', { description: getErrorMessage(error) })
            setNote('')
            onClose()
          } else {
            // keep the dialog open so the reviewer can try again without retyping the note
            toast.error("Couldn't save the review", { description: getErrorMessage(error) })
          }
        },
      },
    )
  }

  return (
    <Dialog open={decision !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label htmlFor="review-note" className="text-sm font-medium">
            Note <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Textarea
            id="review-note"
            value={note}
            maxLength={NOTE_MAX}
            onChange={(event) => setNote(event.target.value)}
            placeholder={shown === 'approve' ? 'e.g. Customer confirmed the payment' : 'e.g. Card reported stolen'}
            disabled={review.isPending}
          />
          <p className="text-right text-xs text-muted-foreground tabular-nums">
            {note.length}/{NOTE_MAX}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={review.isPending}>
            Cancel
          </Button>
          <Button
            variant={shown === 'block' ? 'destructive' : 'default'}
            onClick={submit}
            disabled={review.isPending}
          >
            {review.isPending ? copy.pending : copy.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

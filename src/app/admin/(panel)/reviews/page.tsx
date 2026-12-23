import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/ActionForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { getAllReviews } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { addReview, deleteReview } from "../../actions";

export const metadata: Metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  await requireAdmin();
  const rows = await getAllReviews();
  return (
    <div className="narrow">
      <h1 className="title">Reviews</h1>
      {rows.length === 0 && <p className="empty">No reviews yet. Until you add the first one, the shop asks customers to share theirs on WhatsApp.</p>}
      {rows.map((r) => (
        <div className="order" key={r.id}>
          <p>{r.text}{"\n"}<strong>{r.name}</strong></p>
          <ConfirmButton action={deleteReview} id={r.id} question={`Delete the review from ${r.name}?`}>Delete</ConfirmButton>
        </div>
      ))}
      <h2 className="sub">Add a review</h2>
      <ActionForm action={addReview} button="Add review" clearAfter>
        <label>What the customer said<textarea name="text" rows={3} required maxLength={500} /><small>Only real words from a real customer.</small></label>
        <label>Customer name<input name="name" required maxLength={60} /></label>
      </ActionForm>
    </div>
  );
}

import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/ActionForm";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { getSettings } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { saveSettings } from "../../actions";

export const metadata: Metadata = { title: "Shop details" };

export default async function ShopPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <div className="narrow">
      <h1 className="title">Shop details</h1>
      <ActionForm action={saveSettings} button="Save">
        <label>WhatsApp number<input name="whatsapp" type="tel" placeholder="98765 43210" defaultValue={s.whatsapp} /><small>The WhatsApp buttons show once this is filled in.</small></label>
        <label>Instagram name<input name="instagram" placeholder="diyacloset" defaultValue={s.instagram} /></label>
        <label>Shop address<textarea name="address" rows={3} maxLength={300} defaultValue={s.address} /></label>
        <label>Opening hours<input name="hours" placeholder="Mon to Sat, 10 am to 8 pm" maxLength={100} defaultValue={s.hours} /></label>
        <PhotoPicker name="heroBackground" label="Landing background" initial={s.heroBackground ? [s.heroBackground] : []} hint="A wide, calm photo works best: a wall, flowers, fabric. Leave empty for the built-in flower wall." />
        <PhotoPicker name="heroModel" keepClear label="Landing model photo" initial={s.heroModel ? [s.heroModel] : []} hint="Use a cut-out of the model with a see-through background (PNG), standing, head near the top. Leave empty for the built-in saree photo." />
        <fieldset>
          <legend>Delivery</legend>
          <div className="pair">
            <label>Delivery charge (₹)<input name="deliveryFee" inputMode="numeric" placeholder="60" defaultValue={String(s.deliveryFee)} /><small>0 means delivery is always free.</small></label>
            <label>Free delivery from (₹)<input name="freeDeliveryFrom" inputMode="numeric" placeholder="999" defaultValue={String(s.freeDeliveryFrom)} /><small>Bags of this much or more pay no delivery. 0 means never free.</small></label>
          </div>
          <label>
            Delivery areas (pincode check)
            <textarea name="deliveryAreas" rows={4} maxLength={2000} defaultValue={s.deliveryAreas} placeholder={"600, 601 = 2 to 3 days\n6 = 3 to 5 days\n* = 5 to 8 days"} />
            <small>
              One line each: where the pincode starts, then = and how long it takes. * means everywhere else; leave * out
              if you deliver only to the places you list. The longest match wins. Leave empty and dresses show no pincode check.
            </small>
          </label>
        </fieldset>
        <fieldset>
          <legend>What you promise shoppers</legend>
          <small>Each line shows on every dress&apos;s details (and in the bag) only once you fill it in. Write only what you really do; leave it empty otherwise.</small>
          <label>How they pay<input name="paymentMethods" maxLength={60} placeholder="UPI or bank transfer" defaultValue={s.paymentMethods} /><small>Shown as &ldquo;Pay by &hellip; after we confirm&rdquo;.</small></label>
          <label>Size swap<input name="sizeSwap" maxLength={60} placeholder="5-day size swap" defaultValue={s.sizeSwap} /></label>
          <label>Dispatch time<input name="dispatchTime" maxLength={60} placeholder="Ships in 2 to 3 days" defaultValue={s.dispatchTime} /></label>
          <label>Packing photo<input name="packingPhoto" maxLength={60} placeholder="Photo of your parcel before it ships" defaultValue={s.packingPhoto} /></label>
        </fieldset>
        <label>Return &amp; refund policy<textarea name="returnPolicy" rows={6} maxLength={3000} defaultValue={s.returnPolicy} placeholder={"Returns accepted within … days of delivery for …\nRefunds are sent by … within … days."} /><small>Shown on the Return &amp; Refund Policy page, in your words. Leave it empty and that page says only what ordering itself does (nothing is paid before we confirm).</small></label>
      </ActionForm>
    </div>
  );
}

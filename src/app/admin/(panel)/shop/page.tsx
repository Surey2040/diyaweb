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
        </fieldset>
      </ActionForm>
    </div>
  );
}

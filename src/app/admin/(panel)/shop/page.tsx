import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/ActionForm";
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
        <label>Big line on the landing<input name="headline" required maxLength={40} defaultValue={s.headline} /></label>
        <label>Small line under it<input name="tagline" maxLength={80} defaultValue={s.tagline} /></label>
      </ActionForm>
    </div>
  );
}

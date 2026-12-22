import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/ActionForm";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { getGallery } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { saveGallery } from "../../actions";

export const metadata: Metadata = { title: "Photos" };

export default async function PhotosPage() {
  await requireAdmin();
  // The old 5-photo landing collage is no longer on the site, so its picker is gone; its saved photos stay in the database.
  const instagram = await getGallery("instagram");
  return (
    <div className="narrow">
      <h1 className="title">Photos</h1>
      <h2 className="sub">Instagram section</h2>
      <ActionForm action={saveGallery} button="Save Instagram photos">
        <input type="hidden" name="place" value="instagram" />
        <PhotoPicker label="Instagram photos" max={12} initial={instagram} hint="Six photos fill the grid neatly. 1 and 5 show tall." />
      </ActionForm>
    </div>
  );
}

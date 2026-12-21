import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/ActionForm";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { getGallery } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { saveGallery } from "../../actions";

export const metadata: Metadata = { title: "Photos" };

export default async function PhotosPage() {
  await requireAdmin();
  const [landing, instagram] = await Promise.all([getGallery("landing"), getGallery("instagram")]);
  return (
    <div className="narrow">
      <h1 className="title">Photos</h1>
      <h2 className="sub">Landing folders</h2>
      <ActionForm action={saveGallery} button="Save landing photos">
        <input type="hidden" name="place" value="landing" />
        <PhotoPicker label="Landing photos" max={5} initial={landing} hint="Five photos: 1 top left, 2 bottom left, 3 middle, 4 top right, 5 bottom right." />
      </ActionForm>
      <h2 className="sub">Instagram section</h2>
      <ActionForm action={saveGallery} button="Save Instagram photos">
        <input type="hidden" name="place" value="instagram" />
        <PhotoPicker label="Instagram photos" max={12} initial={instagram} hint="Six photos fill the grid neatly. 1 and 5 show tall." />
      </ActionForm>
    </div>
  );
}

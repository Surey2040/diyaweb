import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { getCollections, getProduct } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { deleteProduct, saveProduct } from "../../../actions";

export const metadata: Metadata = { title: "Dress" };

export default async function DressFormPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const raw = (await params).id;
  const id = Number(raw);
  const p = raw !== "new" && Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getProduct(id) : undefined;
  if (raw !== "new" && !p) notFound();
  const groups = await getCollections();
  const tick = (name: string, label: string, on: boolean) => <label className="tick"><input type="checkbox" name={name} defaultChecked={on} />{label}</label>;

  return (
    <div className="narrow">
      <h1 className="title">{p ? "Edit dress" : "Add a dress"}</h1>
      <ActionForm action={saveProduct} button={p ? "Save" : "Add dress"}>
        <input type="hidden" name="id" value={p?.id ?? ""} />
        <PhotoPicker label="Photos" max={8} initial={p?.photos.map((x) => x.imageId) ?? []} hint="Photo 1 is the main photo. Tall photos on a plain, light background look best." />
        <label>Name<input name="name" required maxLength={100} defaultValue={p?.name} /></label>
        <label>Price in rupees<input name="price" inputMode="numeric" placeholder="1250" defaultValue={p?.price || ""} /><small>Leave it empty to show “Ask price”.</small></label>
        <label>Sizes<input name="sizes" placeholder="S, M, L, XL" maxLength={200} defaultValue={p?.sizes.join(", ")} /><small>Put a comma between sizes. Leave it empty for sarees.</small></label>
        <label>Collection<select name="collectionId" defaultValue={p?.collectionId ?? ""}><option value="">None</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <label>About this dress<textarea name="description" rows={4} maxLength={2000} defaultValue={p?.description} /><small>Fabric, length, how to wash.</small></label>
        <fieldset><legend>Show it in</legend>
          {tick("isNew", "New arrivals", p?.isNew ?? true)}
          {tick("isBest", "Best sellers", p?.isBest ?? false)}
          {tick("inCatalogue", "The moving catalogue", p?.inCatalogue ?? true)}
        </fieldset>
        {tick("inStock", "In stock", p?.inStock ?? true)}
      </ActionForm>
      {p && <ConfirmButton action={deleteProduct} id={p.id} question={`Delete ${p.name}? This cannot be undone.`}>Delete this dress</ConfirmButton>}
    </div>
  );
}

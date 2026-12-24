import type { Metadata } from "next";
import { PickMenu } from "@/components/PickMenu";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/ActionForm";
import { CollectionFields } from "@/components/admin/CollectionFields";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { PhotoSlots } from "@/components/admin/PhotoSlots";
import { SizeEditor } from "@/components/admin/SizeEditor";
import { getAllProducts, getCollections, getProduct, getSubcategories } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { deleteProduct, saveProduct } from "../../../actions";

export const metadata: Metadata = { title: "Dress" };

export default async function DressFormPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ collection?: string; variety?: string }>;
}) {
  await requireAdmin();
  const raw = (await params).id;
  // "Add a dress here" on the Collections page opens a new dress already in that collection and variety.
  const here = await searchParams;
  const id = Number(raw);
  const p = raw !== "new" && Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getProduct(id) : undefined;
  if (raw !== "new" && !p) notFound();
  const [collectionRows, varieties, everyDress] = await Promise.all([getCollections(), getSubcategories(), getAllProducts()]);
  // Group words already in use, offered as you type.
  const colourGroups = [...new Set(everyDress.map((d) => d.colourGroup).filter(Boolean))].sort();
  const groups = collectionRows.map((g) => ({
    id: g.id, name: g.name, subs: varieties.filter((v) => v.collectionId === g.id).map((v) => ({ slug: v.slug, name: v.name })),
  }));
  const slots = [0, 1, 2].map((slot) => p?.photos.find((x) => x.position === slot)?.imageId ?? null);
  const tick = (name: string, label: string, on: boolean, hint?: string) => (
    <label className="tick"><input type="checkbox" name={name} defaultChecked={on} /><span>{label}{hint && <small>{hint}</small>}</span></label>
  );

  return (
    <div className="narrow">
      <h1 className="title">{p ? "Edit dress" : "Add a dress"}</h1>
      <ActionForm action={saveProduct} button={p ? "Save" : "Add dress"}>
        <input type="hidden" name="id" value={p?.id ?? ""} />
        <PhotoSlots initial={slots} />
        <div className="pick-field">
          <span aria-hidden="true">Photo style</span>
          <PickMenu
            label="Photo style"
            name="photoStyle"
            defaultValue={p?.fullPhotos ? "full" : "studio"}
            options={[
              { value: "studio", label: "Studio photos on a plain white background" },
              { value: "full", label: "Full photos that fill the card" },
            ]}
          />
        </div>

        <h2 className="sub">The dress</h2>
        <label>Name<input name="name" required maxLength={100} defaultValue={p?.name} placeholder="Indigo Geometric" /></label>
        <CollectionFields
          groups={groups}
          collectionId={p?.collectionId ?? (groups.some((g) => String(g.id) === here.collection) ? Number(here.collection) : null)}
          subcategories={p?.subcategories ?? (here.variety ? [here.variety] : [])}
        />
        <label>Craft words<input name="tags" maxLength={120} defaultValue={p?.tags.join(", ")} placeholder="Coin work, Bell sleeves" /><small>Up to 4, with a comma between them.</small></label>
        <label>Fabric<input name="fabric" maxLength={80} defaultValue={p?.fabric} placeholder="Pure Cotton" /></label>
        <label>About this dress<textarea name="description" rows={4} maxLength={2000} defaultValue={p?.description} /><small>Neck, sleeves, length, what to pair it with.</small></label>
        <label>Wash care<textarea name="care" rows={4} maxLength={600} defaultValue={p?.care} placeholder={"Gentle hand wash\nDry in shade\nWarm iron on the reverse"} /><small>One instruction per line. Leave it empty to show care advice for the fabric.</small></label>

        <h2 className="sub">Price</h2>
        <div className="pair">
          <label>Price in rupees<input name="price" inputMode="numeric" placeholder="799" defaultValue={p?.price || ""} /><small>What the shopper pays. Empty shows “Ask price”.</small></label>
          <label>MRP in rupees<input name="mrp" inputMode="numeric" placeholder="1299" defaultValue={p?.mrp || ""} /><small>Shown crossed out. The shop works out the −% badge.</small></label>
        </div>

        <fieldset>
          <legend>Offer for some days</legend>
          <label>Offer price<input name="offerPrice" inputMode="numeric" placeholder="699" defaultValue={p?.offerPrice || ""} /><small>Less than the price. Empty means no offer.</small></label>
          <div className="pair">
            <label>From<input name="offerStarts" type="date" defaultValue={p?.offerStarts ?? ""} /></label>
            <label>Till (included)<input name="offerEnds" type="date" defaultValue={p?.offerEnds ?? ""} /></label>
          </div>
          <small>Empty dates mean the offer starts now and runs until you remove it. After the last day the normal price comes back by itself.</small>
        </fieldset>

        <SizeEditor sizes={p?.sizes ?? ["S", "M", "L", "XL", "XXL"]} soldOut={p?.soldOutSizes ?? []} stock={p?.stock ?? null} />

        <fieldset><legend>Show it in</legend>
          {tick("isNew", "New arrivals", p?.isNew ?? true, "Set the order under New arrivals.")}
          {tick("inCatalogue", "Shown first in the home page's shop grid", p?.inCatalogue ?? false)}
        </fieldset>
        <label>Colour dot beside the name<input name="accent" type="color" defaultValue={p?.accent || "#5b3a6e"} /></label>

        <fieldset><legend>Same dress in other colours</legend>
          <div className="pair">
            <label>This colour<input name="colourName" maxLength={30} defaultValue={p?.colourName} placeholder="Black" /></label>
            <label>Colour group<input name="colourGroup" maxLength={40} list="colour-groups" defaultValue={p?.colourGroup} placeholder="anarkali-01" /></label>
          </div>
          <datalist id="colour-groups">{colourGroups.map((g) => <option key={g} value={g} />)}</datalist>
          <small>Give every colour of one dress the same group word. The dress page then shows them side by side, each with its photo and colour name. Leave both empty for a dress with one colour.</small>
        </fieldset>

        <fieldset><legend>Status</legend>
          {tick("inStock", "In stock", p?.inStock ?? true, "Ignored when pieces are counted: the count decides.")}
          {tick("hidden", "Hide from the shop", p?.hidden ?? false, "Kept here as a draft. Shoppers cannot see or order it.")}
        </fieldset>
      </ActionForm>
      {p && <ConfirmButton action={deleteProduct} id={p.id} question={`Delete ${p.name}? This cannot be undone.`}>Delete this dress</ConfirmButton>}
    </div>
  );
}

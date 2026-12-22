import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/ActionForm";
import { Photo } from "@/components/Photo";
import { priceText } from "@/lib/format";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { priceToday, shortDate, todayInIndia } from "@/lib/pricing";
import { getAllProducts, getCollections, getSubcategories, type ProductRow } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { deleteCollection, deleteVariety, saveCollection, saveVariety } from "../../actions";

export const metadata: Metadata = { title: "Collections" };
const NONE: string[] = [];

/** The wide card at the top of the collection page (or shown when a variety is picked). */
function CardFields({ banner, line, fallback, placeholder }: { banner: string | null; line: string; fallback: string; placeholder: string }) {
  return (
    <fieldset>
      <legend>Landing card</legend>
      <PhotoPicker name="banner" label="Card photo" initial={banner ? [banner] : NONE} hint={`A wide photo works best: the card is phone-wide and medium tall. Leave it empty to use ${fallback}.`} />
      <label>Card line<input name="bannerLine" maxLength={90} defaultValue={line} placeholder={placeholder} /><small>A short line under the name. Leave it empty for none.</small></label>
    </fieldset>
  );
}

/** The dresses inside a collection or variety, each one tap away from its full details. */
function DressList({ dresses, empty, addHref }: { dresses: ProductRow[]; empty: string; addHref: string }) {
  const today = todayInIndia();
  return (
    <div className="in-list">
      {dresses.length === 0 && <p className="note">{empty}</p>}
      {dresses.map((d) => {
        const left = d.stock ? Object.values(d.stock).reduce((sum, n) => sum + Math.max(0, n), 0) : null;
        const status = d.hidden ? "Hidden" : left === 0 ? "None left: not in the shop" : left !== null ? `${left} left` : d.inStock ? "" : "Sold out";
        return (
          <Link className="in-item" href={`/admin/dresses/${d.id}`} key={d.id}>
            <Photo id={d.photos[0]?.imageId ?? null} />
            <span className="in-name">{d.name}</span>
            <span className="in-meta">{priceText(priceToday(d, d.collection, today).price)}{status && ` · ${status}`}</span>
          </Link>
        );
      })}
      <Link className="btn small light in-add" href={addHref}>+ Add a dress here</Link>
    </div>
  );
}

export default async function CollectionsPage() {
  await requireAdmin();
  const [groups, varieties, dresses] = await Promise.all([getCollections(), getSubcategories(), getAllProducts()]);
  return (
    <div className="narrow">
      <h1 className="title">Collections</h1>
      <p className="note">A collection is a big group on the home page, like Kurtis. Varieties are the types inside it, like Short Kurthi: shoppers filter by them on the collection page.</p>
      {groups.map((g) => {
        const own = varieties.filter((v) => v.collectionId === g.id);
        const inside = dresses.filter((d) => d.collectionId === g.id);
        return (
          <details className="fold" key={g.id}>
            <summary>
              {g.name}
              <span className="fold-count">{inside.length} {inside.length === 1 ? "dress" : "dresses"} · {own.length} {own.length === 1 ? "variety" : "varieties"}</span>
              {g.discountPercent > 0 && <span className="chip">{g.discountPercent}% off{g.discountEnds ? ` till ${shortDate(g.discountEnds)}` : ""}</span>}
            </summary>
            <h3 className="in-head">Dresses in {g.name}</h3>
            <DressList dresses={inside} empty={`No dresses in ${g.name} yet.`} addHref={`/admin/dresses/new?collection=${g.id}`} />
            <h3 className="in-head">Name, photo and offer</h3>
            <ActionForm action={saveCollection} button="Save">
              <input type="hidden" name="id" value={g.id} />
              <label>Name<input name="name" required maxLength={40} defaultValue={g.name} /></label>
              <label>Place in the list<input name="position" type="number" min={0} max={999} defaultValue={g.position} /></label>
              <PhotoPicker label="Photo" initial={g.imageId ? [g.imageId] : NONE} />
              <CardFields banner={g.banner} line={g.bannerLine} fallback="the photo above, or the first dress" placeholder="Everyday kurtis, handpicked in small batches" />
              <fieldset>
                <legend>Offer on the whole collection</legend>
                <label>% off every dress<input name="discountPercent" inputMode="numeric" placeholder="20" defaultValue={g.discountPercent || ""} /><small>Empty means no offer. A dress&apos;s own offer price wins when it is lower.</small></label>
                <div className="pair">
                  <label>From<input name="discountStarts" type="date" defaultValue={g.discountStarts ?? ""} /></label>
                  <label>Till (included)<input name="discountEnds" type="date" defaultValue={g.discountEnds ?? ""} /></label>
                </div>
                <small>After the last day the normal prices come back by themselves.</small>
              </fieldset>
            </ActionForm>

            <section className="varieties" aria-label={`Varieties in ${g.name}`}>
              <h3>Varieties in {g.name}</h3>
              {own.length === 0 && <p className="note">No varieties yet. Add one below, then tick it on each dress.</p>}
              {own.map((v) => {
                const count = inside.filter((d) => d.subcategories.includes(v.slug)).length;
                return (
                  <details className="variety" key={v.id}>
                    <summary>{v.name}<span className="fold-count">{count} {count === 1 ? "dress" : "dresses"}</span></summary>
                    <DressList
                      dresses={inside.filter((d) => d.subcategories.includes(v.slug))}
                      empty={`No dresses in ${v.name} yet. Add one, or tick ${v.name} on a dress.`}
                      addHref={`/admin/dresses/new?collection=${g.id}&variety=${encodeURIComponent(v.slug)}`}
                    />
                    <ActionForm action={saveVariety} button="Save variety">
                      <input type="hidden" name="id" value={v.id} />
                      <input type="hidden" name="collectionId" value={g.id} />
                      <div className="pair">
                        <label>Name<input name="name" required maxLength={40} defaultValue={v.name} /></label>
                        <label>Place<input name="position" type="number" min={0} max={999} defaultValue={v.position} /></label>
                      </div>
                      <PhotoPicker label="Round chip photo" initial={v.photo ? [v.photo] : NONE} hint="Empty uses the first dress's photo." />
                      <CardFields banner={v.banner} line={v.bannerLine} fallback="the round chip photo" placeholder={`${v.name}, picked for you`} />
                    </ActionForm>
                    <ConfirmButton action={deleteVariety} id={v.id} question={`Delete ${v.name}? Its dresses stay in ${g.name}.`}>Delete variety</ConfirmButton>
                  </details>
                );
              })}
              <ActionForm action={saveVariety} button="Add variety" clearAfter>
                <input type="hidden" name="id" value="" />
                <input type="hidden" name="collectionId" value={g.id} />
                <input type="hidden" name="position" value={(own.at(-1)?.position ?? -1) + 1} />
                <label>New variety<input name="name" required maxLength={40} placeholder={g.name.toLowerCase().includes("kurt") ? "Short Kurthi" : "Printed"} /></label>
                <PhotoPicker label="Round chip photo" initial={NONE} />
                <CardFields banner={null} line="" fallback="the round chip photo" placeholder="Short and easy for every day" />
              </ActionForm>
            </section>

            <ConfirmButton action={deleteCollection} id={g.id} question={`Delete ${g.name} and its varieties? Its dresses stay in the shop.`}>Delete collection</ConfirmButton>
          </details>
        );
      })}
      <h2 className="sub">Add a collection</h2>
      <ActionForm action={saveCollection} button="Add collection" clearAfter>
        <input type="hidden" name="id" value="" />
        <input type="hidden" name="position" value={(groups.at(-1)?.position ?? -1) + 1} />
        <label>Name<input name="name" required maxLength={40} placeholder="Sarees" /></label>
        <PhotoPicker label="Photo" initial={NONE} />
        <CardFields banner={null} line="" fallback="the photo above, or the first dress" placeholder="Drapes for every occasion" />
      </ActionForm>
      <p className="note">After adding it, open it above to add its varieties.</p>
    </div>
  );
}

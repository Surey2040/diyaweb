import type { Metadata } from "next";
import { PickMenu } from "@/components/PickMenu";
import Link from "next/link";
import { Photo } from "@/components/Photo";
import { priceText } from "@/lib/format";
import { priceToday, todayInIndia } from "@/lib/pricing";
import { getAllProducts } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { moveArrival, setArrival } from "../../actions";

export const metadata: Metadata = { title: "New arrivals" };

export default async function ArrivalsPage() {
  await requireAdmin();
  const all = await getAllProducts();
  const today = todayInIndia();
  const list = all
    .filter((p) => p.isNew)
    .sort((a, b) => a.newPosition - b.newPosition || b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
  const others = all.filter((p) => !p.isNew);

  return (
    <div className="narrow">
      <h1 className="title">New arrivals</h1>
      <p className="note">The home page carousel shows these, top first. Use the arrows to change the order.</p>
      {list.length === 0 && <p className="empty">No new arrivals. The section stays hidden on the home page until you add one.</p>}
      <ol className="arrival-list">
        {list.map((p, i) => (
          <li className={`line${p.hidden ? " is-hidden" : ""}`} key={p.id}>
            <Photo id={p.photos[0]?.imageId ?? null} />
            <div className="line-main">
              <div className="line-top">
                <Link href={`/admin/dresses/${p.id}`}>{i + 1}. {p.name}</Link>
                <span>{priceText(priceToday(p, p.collection, today).price)}</span>
              </div>
              {(p.hidden || !p.inStock) && <span className="chips"><span className="chip">{p.hidden ? "Hidden: not shown" : "Sold out"}</span></span>}
              <div className="row arrival-tools">
                <form action={moveArrival}>
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="dir" value="up" />
                  <button className="icon-step" disabled={i === 0} aria-label={`Move ${p.name} up`}>↑</button>
                </form>
                <form action={moveArrival}>
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="dir" value="down" />
                  <button className="icon-step" disabled={i === list.length - 1} aria-label={`Move ${p.name} down`}>↓</button>
                </form>
                <form action={setArrival} className="push-right">
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="on" value="no" />
                  <button className="plain" aria-label={`Take ${p.name} out of new arrivals`}>Take out</button>
                </form>
              </div>
            </div>
          </li>
        ))}
      </ol>

      {others.length > 0 && (
        <>
          <h2 className="sub">Add a dress</h2>
          <form action={setArrival} className="row add-arrival">
            <input type="hidden" name="on" value="yes" />
            <PickMenu
              label="Dress to add"
              name="id"
              defaultValue=""
              options={[{ value: "", label: "Choose a dress" }, ...others.map((p) => ({ value: String(p.id), label: `${p.name}${p.hidden ? " (hidden)" : ""}` }))]}
            />
            <button className="btn">Add to the top</button>
          </form>
        </>
      )}
    </div>
  );
}

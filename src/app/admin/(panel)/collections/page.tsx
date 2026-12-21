import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/ActionForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { PhotoPicker } from "@/components/admin/PhotoPicker";
import { getCollections } from "@/lib/queries";
import { requireAdmin } from "@/lib/session";
import { deleteCollection, saveCollection } from "../../actions";

export const metadata: Metadata = { title: "Collections" };
const NONE: string[] = [];

export default async function CollectionsPage() {
  await requireAdmin();
  const groups = await getCollections();
  return (
    <div className="narrow">
      <h1 className="title">Collections</h1>
      {groups.map((g) => (
        <details className="fold" key={g.id}>
          <summary>{g.name}</summary>
          <ActionForm action={saveCollection} button="Save">
            <input type="hidden" name="id" value={g.id} />
            <label>Name<input name="name" required maxLength={40} defaultValue={g.name} /></label>
            <label>Place in the list<input name="position" type="number" min={0} max={999} defaultValue={g.position} /></label>
            <PhotoPicker label="Photo" initial={g.imageId ? [g.imageId] : NONE} />
          </ActionForm>
          <ConfirmButton action={deleteCollection} id={g.id} question={`Delete ${g.name}? Its dresses stay in the shop.`}>Delete collection</ConfirmButton>
        </details>
      ))}
      <h2 className="sub">Add a collection</h2>
      <ActionForm action={saveCollection} button="Add collection" clearAfter>
        <input type="hidden" name="id" value="" />
        <input type="hidden" name="position" value={(groups.at(-1)?.position ?? -1) + 1} />
        <label>Name<input name="name" required maxLength={40} /></label>
        <PhotoPicker label="Photo" initial={NONE} />
      </ActionForm>
    </div>
  );
}

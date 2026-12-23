"use client";

import { useState } from "react";
import { PickMenu } from "../PickMenu";

type Group = { id: number; name: string; subs: { slug: string; name: string }[] };

/** The collection, and the sub-categories that collection has (Full Kurthi, Short Kurthi…). */
export function CollectionFields({ groups, collectionId, subcategories }: { groups: Group[]; collectionId: number | null; subcategories: string[] }) {
  const [picked, setPicked] = useState(collectionId ? String(collectionId) : "");
  const group = groups.find((g) => String(g.id) === picked);

  return (
    <>
      <div className="pick-field">
        <span aria-hidden="true">Collection</span>
        <PickMenu
          label="Collection"
          name="collectionId"
          value={picked}
          options={[{ value: "", label: "None" }, ...groups.map((g) => ({ value: String(g.id), label: g.name }))]}
          onChange={setPicked}
        />
      </div>
      {group && group.subs.length > 0 && (
        <fieldset key={group.id}>
          <legend>Type inside {group.name}</legend>
          {group.subs.map((s) => (
            <label className="tick" key={s.slug}>
              <input type="checkbox" name="subcategories" value={s.slug} defaultChecked={subcategories.includes(s.slug)} />{s.name}
            </label>
          ))}
          <small>Shoppers filter by these round chips on the collection page.</small>
        </fieldset>
      )}
      {group && group.subs.length === 0 && <small>{group.name} has no varieties yet. Add them under Collections.</small>}
    </>
  );
}

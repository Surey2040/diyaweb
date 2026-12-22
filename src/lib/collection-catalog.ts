export type SubCategory = {
  slug: string;
  name: string;
  photo: string;
};

/**
 * The varieties that used to be built into the code, for the 5 first collections. They are copied into the
 * database once (see importSubcategories); after that they are added and edited under Collections in admin.
 * `allPhoto` stays the round "All" chip's photo until the collection has its own photo.
 */
export const BUILT_IN_SUBCATEGORIES: Record<string, { allPhoto: string; items: SubCategory[] }> = {
  kurtis: {
    allPhoto: "/arrivals/01-maroon-paisley.webp",
    items: [
      {
        slug: "full-kurthi",
        name: "Full Kurthi",
        photo: "/arrivals/03-emerald-a-line.webp",
      },
      {
        slug: "short-kurthi",
        name: "Short Kurthi",
        photo: "/hero/black-corset.webp",
      },
      {
        slug: "back-knot-kurthi",
        name: "Back Knot Kurthi",
        photo: "/hero/pink-back-knot-fabric.webp",
      },
    ],
  },
  "raw-silks": {
    allPhoto: "/hero/red-raw-silk-fabric.webp",
    items: [
      {
        slug: "raw-silk-set",
        name: "Raw Silk Set",
        photo: "/hero/red-raw-silk.webp",
      },
      {
        slug: "raw-silk-top",
        name: "Raw Silk Top",
        photo: "/arrivals/07-olive-tassel.webp",
      },
    ],
  },
  "co-ord-set": {
    allPhoto: "/posters/everyday-edit.webp",
    items: [
      {
        slug: "printed-co-ords",
        name: "Printed Co-ords",
        photo: "/posters/everyday-edit.webp",
      },
      {
        slug: "back-knot-sets",
        name: "Back Knot Sets",
        photo: "/hero/pink-back-knot-fabric.webp",
      },
      {
        slug: "festive-co-ords",
        name: "Festive Co-ords",
        photo: "/hero/red-raw-silk-fabric.webp",
      },
    ],
  },
  cotton: {
    allPhoto: "/arrivals/05-teal-vine.webp",
    items: [
      {
        slug: "block-cotton",
        name: "Block Print",
        photo: "/arrivals/06-indigo-coin.webp",
      },
      {
        slug: "embroidered-cotton",
        name: "Embroidered",
        photo: "/arrivals/05-teal-vine.webp",
      },
      {
        slug: "slub-cotton",
        name: "Slub & Handloom",
        photo: "/arrivals/08-rust-lotus.webp",
      },
      {
        slug: "cotton-tunics",
        name: "Daily Tunics",
        photo: "/arrivals/02-peacock-blue.webp",
      },
    ],
  },
  rayon: {
    allPhoto: "/arrivals/04-turquoise-bell.webp",
    items: [
      {
        slug: "flared-bell",
        name: "Bell Sleeves",
        photo: "/arrivals/04-turquoise-bell.webp",
      },
      {
        slug: "a-line-drapes",
        name: "A-Line Drapes",
        photo: "/arrivals/03-emerald-a-line.webp",
      },
      {
        slug: "floral-rayon",
        name: "Floral Prints",
        photo: "/hero/lavender-floral-fabric.webp",
      },
    ],
  },
};

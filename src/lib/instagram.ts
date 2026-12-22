import { photoUrl } from "@/lib/format";

export type IgProfile = {
  username: string;
  avatar?: string;
  followers?: number;
  following?: number;
};

export type IgPost = {
  id: string;
  image: string;
  alt: string;
  href: string;
  caption?: string;
  mediaType?: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  likes?: number;
};

type BeholdPost = {
  id?: string;
  caption?: string;
  permalink?: string;
  mediaType?: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  mediaUrl?: string;
  thumbnailUrl?: string;
  likeCount?: number;
  sizes?: {
    small?: { mediaUrl?: string };
    medium?: { mediaUrl?: string };
    large?: { mediaUrl?: string };
  };
};

type BeholdResponse = {
  username?: string;
  profilePictureUrl?: string;
  followersCount?: number;
  followsCount?: number;
  posts?: BeholdPost[];
};

const FALLBACK_LOCAL = [
  "/arrivals/views/indigo-geometric/neck.webp",
  "/posters/everyday-edit.webp",
  "/arrivals/views/rust-lotus/neck.webp",
  "/posters/festive-glow.webp",
  "/arrivals/views/olive-dori/neck.webp",
  "/arrivals/views/emerald-floral/neck.webp",
];

/**
 * Fetches latest Instagram posts from Behold.so with a 1-hour server cache.
 * - Zero client JS overhead / zero iframe lag
 * - Max 24 requests/day (well inside Behold's free tier regardless of visitor count)
 * - Falls back seamlessly to `/admin/photos` gallery, then curated boutique shots.
 */
export async function getInstagramFeed(
  galleryIds: string[],
  handle: string,
): Promise<{ posts: IgPost[]; isLive: boolean; profile?: IgProfile }> {
  const cleanHandle = handle.replace(/^@/, "") || "diyacloset._";
  const profileUrl = `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`;
  const feedUrl = process.env.BEHOLD_FEED_URL?.trim();

  if (feedUrl && feedUrl.startsWith("https://")) {
    try {
      const res = await fetch(feedUrl, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as BeholdPost[] | BeholdResponse;
        const obj = Array.isArray(data) ? undefined : data;
        const rawList = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : [];
        const livePosts: IgPost[] = [];
        for (let i = 0; i < Math.min(rawList.length, 6); i++) {
          const p = rawList[i]!;
          const img =
            p.sizes?.medium?.mediaUrl ??
            p.sizes?.large?.mediaUrl ??
            p.thumbnailUrl ??
            p.mediaUrl ??
            "";
          if (!img) continue;
          const caption = p.caption?.trim();
          livePosts.push({
            id: p.id ?? `ig-${i}`,
            image: img,
            alt: caption ? caption.slice(0, 90) : "Diya Closet Instagram post",
            href: p.permalink || profileUrl,
            ...(caption ? { caption } : {}),
            ...(p.mediaType ? { mediaType: p.mediaType } : {}),
            ...(typeof p.likeCount === "number" ? { likes: p.likeCount } : {}),
          });
        }

        if (livePosts.length > 0) {
          const profile: IgProfile | undefined = obj?.username
            ? {
                username: obj.username,
                ...(obj.profilePictureUrl ? { avatar: obj.profilePictureUrl } : {}),
                ...(typeof obj.followersCount === "number" ? { followers: obj.followersCount } : {}),
                ...(typeof obj.followsCount === "number" ? { following: obj.followsCount } : {}),
              }
            : undefined;
          return { posts: livePosts, isLive: true, ...(profile ? { profile } : {}) };
        }
      }
    } catch {
      // Silently fall back to admin gallery / curated local images.
    }
  }

  const galleryPosts: IgPost[] = galleryIds
    .slice(0, 6)
    .map((id, i) => {
      const src = photoUrl(id, "thumb");
      if (!src) return null;
      return {
        id: `gal-${id}-${i}`,
        image: src,
        alt: `Diya Closet look ${i + 1}`,
        href: profileUrl,
      } satisfies IgPost;
    })
    .filter((x): x is IgPost => x !== null);

  if (galleryPosts.length >= 6) return { posts: galleryPosts, isLive: false };

  const padded: IgPost[] = [...galleryPosts];
  for (let i = padded.length; i < 6; i++) {
    padded.push({
      id: `local-${i}`,
      image: FALLBACK_LOCAL[i % FALLBACK_LOCAL.length]!,
      alt: `Diya Closet curated look ${i + 1}`,
      href: profileUrl,
    });
  }
  return { posts: padded, isLive: false };
}

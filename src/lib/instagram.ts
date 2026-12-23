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

/** Grid tiles are small: the 600px copies (neck-sm.webp, ~125 KB) instead of the 900px originals (~400 KB). */
const FALLBACK_LOCAL = [
  "/arrivals/views/indigo-geometric/neck-sm.webp",
  "/posters/everyday-edit.webp",
  "/arrivals/views/rust-lotus/neck-sm.webp",
  "/posters/festive-glow.webp",
  "/arrivals/views/olive-dori/neck-sm.webp",
  "/arrivals/views/emerald-floral/neck-sm.webp",
];

/**
 * The shop pages are rendered for every visit (`dynamic = "force-dynamic"`), which turns off fetch()
 * caching, so the Behold feed is kept here in server memory instead: fetched at most once an hour,
 * and after a failure not tried again for 5 minutes, so a slow Behold never holds up each page.
 */
const LIVE_TTL = 60 * 60 * 1000;
const FAIL_TTL = 5 * 60 * 1000;
type LiveFeed = { posts: IgPost[]; profile?: IgProfile } | null;
let liveCache: { url: string; at: number; ttl: number; feed: LiveFeed } | undefined;

async function cachedLiveFeed(feedUrl: string, profileUrl: string): Promise<LiveFeed> {
  const now = Date.now();
  if (liveCache && liveCache.url === feedUrl && now - liveCache.at < liveCache.ttl) return liveCache.feed;
  const feed = await fetchLiveFeed(feedUrl, profileUrl);
  liveCache = { url: feedUrl, at: now, ttl: feed ? LIVE_TTL : FAIL_TTL, feed };
  return feed;
}

/**
 * Latest Instagram posts from Behold.so (cached above), falling back to the `/admin/photos` gallery,
 * then curated boutique shots.
 */
export async function getInstagramFeed(
  galleryIds: string[],
  handle: string,
): Promise<{ posts: IgPost[]; isLive: boolean; profile?: IgProfile }> {
  const cleanHandle = handle.replace(/^@/, "") || "diyacloset._";
  const profileUrl = `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`;
  const feedUrl = process.env.BEHOLD_FEED_URL?.trim();

  if (feedUrl && feedUrl.startsWith("https://")) {
    const live = await cachedLiveFeed(feedUrl, profileUrl);
    if (live) return { posts: live.posts, isLive: true, ...(live.profile ? { profile: live.profile } : {}) };
  }

  return galleryFeed(galleryIds, profileUrl);
}

/** One Behold request. Null when it fails or has no usable posts. */
async function fetchLiveFeed(feedUrl: string, profileUrl: string): Promise<LiveFeed> {
  try {
      const res = await fetch(feedUrl, {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = (await res.json()) as BeholdPost[] | BeholdResponse;
        const obj = Array.isArray(data) ? undefined : data;
        const rawList = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : [];
        const livePosts: IgPost[] = [];
        // Up to 6 posts that have a picture; posts without one are skipped, not counted.
        for (let i = 0; i < rawList.length && livePosts.length < 6; i++) {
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
          return { posts: livePosts, ...(profile ? { profile } : {}) };
        }
      }
  } catch {
    // Fall back to the admin gallery / curated local images.
  }
  return null;
}

function galleryFeed(galleryIds: string[], profileUrl: string): { posts: IgPost[]; isLive: boolean } {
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

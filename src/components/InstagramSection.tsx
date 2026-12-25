import type { CSSProperties } from "react";
import type { IgPost, IgProfile } from "@/lib/instagram";
import { CheckBadgeIcon, HeartIcon, InstagramIcon, LayersIcon, PlayIcon } from "./icons";

export function InstagramSection({
  handle,
  posts,
  isLive,
  profile,
}: {
  handle: string;
  posts: IgPost[];
  isLive: boolean;
  profile?: IgProfile;
}) {
  const cleanHandle = (profile?.username || handle).replace(/^@/, "") || "diyacloset._";
  const profileUrl = `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`;
  // Phones: full rows of 3 only (5 posts → 3), unless there are fewer than 3 in all.
  const phoneCount = posts.length >= 3 ? Math.floor(posts.length / 3) * 3 : posts.length;

  return (
    <section className="ig-section" id="instagram" aria-label="Diya Closet on Instagram">
      <div className="wrap">
        <div className="ig-head">
          <h2 className="title">On <em>Instagram</em></h2>
          {isLive && (
            <span className="ig-live-pill">
              <i aria-hidden="true" />
              Live feed
            </span>
          )}
        </div>

        {/* Boutique IG Profile Card */}
        <div className="ig-profile">
          <a className="ig-avatar" href={profileUrl} target="_blank" rel="noopener" aria-label={`Open @${cleanHandle} on Instagram`}>
            <span>
              {profile?.avatar ? (
                <img className="ig-dp" src={profile.avatar} alt={cleanHandle} width={58} height={58} />
              ) : (
                <img src="/logo-plum-sm.webp" alt="Diya Closet" width={48} height={22} />
              )}
            </span>
          </a>

          <div className="ig-profile-info">
            <div className="ig-name-row">
              <strong>{profile?.username ? `@${cleanHandle}` : "Diya Closet"}</strong>
              <CheckBadgeIcon />
            </div>
            {profile?.followers !== undefined ? (
              <span className="ig-handle">{profile.followers.toLocaleString("en-IN")} followers{profile.following !== undefined ? ` · ${profile.following} following` : ""}</span>
            ) : (
              <span className="ig-handle">@{cleanHandle}</span>
            )}
            <p className="ig-bio">Small-batch kurtis, festive silk sets &amp; daily drops</p>
          </div>

          <a className="ig-follow-btn" href={profileUrl} target="_blank" rel="noopener">
            <InstagramIcon />
            <span>Follow</span>
          </a>
        </div>

        {/* 3 per row on phones; one row of up to 6 on wider screens. Any count fills the grid evenly. Only real posts (Behold). */}
        {posts.length > 0 && <div className="ig-posts" style={{ "--ig-cols": Math.min(Math.max(posts.length, 1), 6) } as CSSProperties}>
          {posts.map((post, i) => (
            <a
              key={post.id}
              className={i < phoneCount ? "ig-tile" : "ig-tile ig-wide-only"}
              href={post.href}
              target="_blank"
              rel="noopener"
              aria-label={post.alt}
            >
              <img src={post.image} alt={post.alt} loading="lazy" decoding="async" />

              {post.mediaType === "VIDEO" && (
                <span className="ig-type" aria-hidden="true">
                  <PlayIcon />
                </span>
              )}
              {post.mediaType === "CAROUSEL_ALBUM" && (
                <span className="ig-type" aria-hidden="true">
                  <LayersIcon />
                </span>
              )}

              <span className="ig-hover" aria-hidden="true">
                {typeof post.likes === "number" && post.likes > 0 && (
                  <span className="ig-likes"><HeartIcon />{post.likes}</span>
                )}
                {post.caption ? <small>{post.caption.slice(0, 60)}{post.caption.length > 60 ? "…" : ""}</small> : null}
                <b>View post ↗</b>
              </span>
            </a>
          ))}
        </div>}
      </div>
    </section>
  );
}

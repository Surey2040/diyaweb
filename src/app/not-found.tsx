import Link from "next/link";

export default function NotFound() {
  return (
    <main className="message">
      <h1 className="title">This page is not here</h1>
      <p>The dress may be sold, or the link is old.</p>
      <Link className="btn" href="/">Go to the shop</Link>
    </main>
  );
}

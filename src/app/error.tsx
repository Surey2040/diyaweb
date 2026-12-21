"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="message">
      <h1 className="title">This page did not load</h1>
      <p>Try once more. If it keeps happening, come back in a few minutes.</p>
      <button type="button" className="btn" onClick={reset}>Try again</button>
    </main>
  );
}

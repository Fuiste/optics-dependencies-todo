export function meta() {
  return [
    { title: "Optics + Dependencies Todo" },
    {
      name: "description",
      content: "A tiny Todo app powered by @fuiste/optics and @fuiste/dependencies.",
    },
  ];
}

export default function Home() {
  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">Kitchen Sink</p>
        <h1>Optics + Dependencies Todo</h1>
        <p>
          A minimal React Router v7 app shell. The monoids arrive in the next
          commit.
        </p>
      </section>
    </main>
  );
}

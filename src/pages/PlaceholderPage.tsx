interface PlaceholderPageProps {
  title: string;
}

export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <section>
      <h1 className="font-display text-4xl font-bold uppercase tracking-wide text-deep-green dark:text-chalk sm:text-5xl">
        {title}
      </h1>
    </section>
  );
}

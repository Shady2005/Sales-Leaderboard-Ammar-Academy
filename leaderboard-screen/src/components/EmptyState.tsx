interface EmptyStateProps {
  title?: string;
  subtitle?: string;
}

export function EmptyState({
  title = "Sales Leaderboard",
  subtitle = "Waiting for sales data from the CRM…",
}: EmptyStateProps) {
  return (
    <section className="aa-empty" aria-label="Leaderboard waiting for data">
      <div className="aa-empty__card">
        <div className="aa-empty__mark" aria-hidden="true" />
        <h2 className="aa-empty__title">{title}</h2>
        <p className="aa-empty__subtitle">{subtitle}</p>
      </div>
    </section>
  );
}

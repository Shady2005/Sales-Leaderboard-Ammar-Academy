export function NotAuthorised() {
  return (
    <main className="aa-empty" aria-label="Access not authorised">
      <div className="aa-empty__card">
        <div className="aa-empty__mark" aria-hidden="true" />
        <h2 className="aa-empty__title">Not authorised</h2>
        <p className="aa-empty__subtitle">
          Open this screen using the private TV address.
        </p>
      </div>
    </main>
  );
}

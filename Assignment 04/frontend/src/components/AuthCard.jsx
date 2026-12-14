export default function AuthCard({ title, subtitle, children }) {
  return (
    <main className="auth-page">
      <div className="card shadow auth-card">
        <div className="card-body p-4">
          <h1 className="h3 text-center brand-text mb-1"><i className="bi bi-tools me-2" />FixFlow</h1>
          <p className="text-center text-muted">{subtitle}</p>
          <h2 className="h5 mb-3">{title}</h2>
          {children}
        </div>
      </div>
    </main>
  );
}

export function LoadingSpinner({ label = "Chargement des données télémétriques…" }) {
  return (
    <div className="loading-box" role="status">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action = null }) {
  return (
    <div className="loading-box" style={{ padding: "32px 16px", textAlign: "center" }}>
      {Icon && <Icon size={32} style={{ color: "var(--sable-500)" }} />}
      <strong style={{ color: "var(--sable-100)" }}>{title}</strong>
      {description && (
        <span style={{ maxWidth: 420, fontSize: "0.88rem" }}>{description}</span>
      )}
      {action}
    </div>
  );
}

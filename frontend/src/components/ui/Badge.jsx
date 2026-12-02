export function Badge({ variant = "info", children, className = "" }) {
  return <span className={`badge badge-${variant} ${className}`}>{children}</span>;
}

export function DataSourceBadge({ isSimulated, label }) {
  if (isSimulated) {
    return <Badge variant="simulated">{label || "SIMULÉ"}</Badge>;
  }
  return <Badge variant="ok">{label || "DONNÉE RÉELLE"}</Badge>;
}

export function severityToBadgeVariant(severity) {
  switch (severity) {
    case "CRITICAL":
    case "NO_GO":
    case "OFFLINE":
    case "FAULTY":
      return "critical";
    case "URGENT":
    case "WARNING":
    case "DEGRADED":
    case "CAUTION":
    case "HIGH":
      return "warning";
    case "OK":
    case "GO":
    case "ONLINE":
    case "OPERATIONAL":
    case "DONE":
    case "RESOLVED":
    case "CLOSED":
      return "ok";
    default:
      return "info";
  }
}

import { DataSourceBadge } from "./Badge";

export function StatCard({
  label,
  value,
  unit = "",
  icon: Icon,
  subtitle = "",
  severity = "normal",
  badge = null,
  isSimulated = undefined,
}) {
  const severityClass =
    severity === "critical"
      ? "severity-critical"
      : severity === "warning"
      ? "severity-warning"
      : "";

  return (
    <article className={`card stat-card ${severityClass}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <div className="stat-icon">
          {Icon && <Icon size={18} strokeWidth={2} />}
        </div>
      </div>

      <div className="stat-value-row">
        <span className="stat-value telemetry-value">{value}</span>
        {unit && <span className="stat-unit">{unit}</span>}
      </div>

      <div className="stat-footer">
        <span>{subtitle}</span>
        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          {badge}
          {typeof isSimulated === "boolean" && <DataSourceBadge isSimulated={isSimulated} />}
        </div>
      </div>
    </article>
  );
}

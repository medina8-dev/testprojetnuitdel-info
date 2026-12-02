import { ArrowLeft, Wrench } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Badge } from "../components/ui/Badge";

export function ModuleShellPage({ title, phaseLabel = "Phase 4", description }) {
  const navigate = useNavigate();
  return (
    <div className="card" style={{ maxWidth: 680 }}>
      <div className="card-header">
        <h1 className="card-title" style={{ fontSize: "1.2rem" }}>
          <Wrench size={19} />
          {title}
        </h1>
        <Badge variant="info">{phaseLabel}</Badge>
      </div>
      <p style={{ color: "var(--texte-secondaire)", marginTop: 0 }}>{description}</p>
      <button type="button" className="btn btn-ghost" onClick={() => navigate("/")}>
        <ArrowLeft size={16} />
        Retour au cockpit
      </button>
    </div>
  );
}

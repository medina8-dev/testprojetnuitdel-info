import { useEffect, useState } from "react";
import { CheckCircle2, CheckSquare, Clock, Edit3, Plus, Trash2 } from "lucide-react";
import api, { extractApiError } from "../services/api";
import { useMissionData } from "../hooks/useMissionData";
import { useOffline } from "../hooks/useOffline";
import { useToast } from "../hooks/useToast";
import { Badge, severityToBadgeVariant } from "../components/ui/Badge";
import { LoadingSpinner } from "../components/ui/LoadingSpinner";
import { Modal } from "../components/ui/Modal";

export function TasksPage() {
  const { mission, refresh } = useMissionData();
  const { isOffline, enqueueAction } = useOffline();
  const { notifySuccess, notifyError, notifyWarning } = useToast();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "PREPARATION",
    priority: "MEDIUM",
    status: "TODO",
    due_at: "",
  });

  const loadTasks = async () => {
    if (!mission?.id || isOffline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get(`/tasks/?mission=${mission.id}`);
      setTasks(data || []);
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de chargement des tâches."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [mission?.id, isOffline]);

  const openCreate = () => {
    setEditingTask(null);
    setForm({
      title: "",
      description: "",
      category: "PREPARATION",
      priority: "MEDIUM",
      status: "TODO",
      due_at: "",
    });
    setModalOpen(true);
  };

  const openEdit = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description || "",
      category: task.category,
      priority: task.priority,
      status: task.status,
      due_at: task.due_at ? task.due_at.slice(0, 16) : "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!mission?.id) return;
    const payload = {
      mission: mission.id,
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      priority: form.priority,
      status: form.status,
      due_at: form.due_at ? new Date(form.due_at).toISOString() : null,
    };

    if (isOffline && !editingTask) {
      enqueueAction({
        label: `Nouvelle tâche : ${payload.title}`,
        method: "post",
        url: "/tasks/",
        payload,
      });
      notifyWarning("Tâche mise en file hors connexion.");
      setModalOpen(false);
      return;
    }

    setSaving(true);
    try {
      if (editingTask) {
        await api.patch(`/tasks/${editingTask.id}/`, payload);
        notifySuccess("Tâche mise à jour.");
      } else {
        await api.post("/tasks/", payload);
        notifySuccess("Tâche ajoutée à la check-list.");
      }
      setModalOpen(false);
      await loadTasks();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Impossible d'enregistrer la tâche."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (task) => {
    if (isOffline) {
      enqueueAction({
        label: `Basculer tâche : ${task.title}`,
        method: "post",
        url: `/tasks/${task.id}/toggle/`,
        payload: {},
      });
      notifyWarning("Action mise en file hors connexion.");
      return;
    }
    try {
      await api.post(`/tasks/${task.id}/toggle/`);
      notifySuccess("Statut mis à jour.");
      await loadTasks();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Erreur de mise à jour."));
    }
  };

  const handleDelete = async (task) => {
    try {
      await api.delete(`/tasks/${task.id}/`);
      notifySuccess("Tâche supprimée.");
      await loadTasks();
      refresh();
    } catch (err) {
      notifyError(extractApiError(err, "Suppression impossible."));
    }
  };

  if (loading && tasks.length === 0) {
    return <LoadingSpinner label="Chargement de la check-list…" />;
  }

  const overdueCount = tasks.filter((t) => t.is_overdue).length;
  const filtered = tasks.filter((t) => {
    if (filter === "OVERDUE") return t.is_overdue;
    if (filter === "OPEN") return t.status !== "DONE";
    if (filter === "DONE") return t.status === "DONE";
    return true;
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <CheckSquare size={24} style={{ color: "var(--sable)" }} />
            Check-list Opérationnelle
          </h1>
          <p className="page-subtitle">
            Suivi des tâches, priorités, retards ({overdueCount}) et historique de complétion.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Nouvelle tâche
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[
          { id: "ALL", label: `Toutes (${tasks.length})` },
          { id: "OPEN", label: `En cours (${tasks.filter((t) => t.status !== "DONE").length})` },
          { id: "OVERDUE", label: `En retard (${overdueCount})` },
          { id: "DONE", label: `Historique terminées (${tasks.filter((t) => t.status === "DONE").length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`btn btn-sm ${filter === tab.id ? "btn-sand" : "btn-ghost"}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tâche</th>
                <th>Catégorie</th>
                <th>Priorité</th>
                <th>Échéance</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => (
                <tr key={task.id}>
                  <td>
                    <div style={{ fontWeight: 600, textDecoration: task.status === "DONE" ? "line-through" : "none" }}>
                      {task.title}
                    </div>
                    {task.description && (
                      <div style={{ fontSize: "0.78rem", color: "var(--texte-secondaire)" }}>
                        {task.description}
                      </div>
                    )}
                  </td>
                  <td>{task.category_display}</td>
                  <td>
                    <Badge variant={severityToBadgeVariant(task.priority)}>{task.priority_display}</Badge>
                  </td>
                  <td className="mono">
                    {task.due_at ? new Date(task.due_at).toLocaleString("fr-FR") : "—"}
                    {task.is_overdue && (
                      <div>
                        <Badge variant="critical">
                          <Clock size={11} />
                          EN RETARD
                        </Badge>
                      </div>
                    )}
                  </td>
                  <td>
                    <Badge variant={severityToBadgeVariant(task.status)}>{task.status_display}</Badge>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleToggle(task)}
                        title="Basculer terminé / à faire"
                      >
                        <CheckCircle2 size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => openEdit(task)}
                        disabled={isOffline}
                        title="Modifier"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleDelete(task)}
                        disabled={isOffline}
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingTask ? "Modifier la tâche" : "Nouvelle tâche"}>
        <form className="form-grid" onSubmit={handleSave}>
          <div className="form-field">
            <label className="form-label">Titre</label>
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Description</label>
            <textarea
              className="textarea"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="grid-3" style={{ gap: 10 }}>
            <div className="form-field">
              <label className="form-label">Catégorie</label>
              <select
                className="select"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                <option value="PREPARATION">Préparation sortie</option>
                <option value="SAFETY">Sécurité</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="SCIENCE">Scientifique</option>
                <option value="LOGISTICS">Logistique</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Priorité</label>
              <select
                className="select"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              >
                <option value="LOW">Basse</option>
                <option value="MEDIUM">Moyenne</option>
                <option value="HIGH">Haute</option>
                <option value="CRITICAL">Critique</option>
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Statut</label>
              <select
                className="select"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="TODO">À faire</option>
                <option value="IN_PROGRESS">En cours</option>
                <option value="DONE">Terminée</option>
              </select>
            </div>
          </div>
          <div className="form-field">
            <label className="form-label">Échéance</label>
            <input
              type="datetime-local"
              className="input"
              value={form.due_at}
              onChange={(e) => setForm((f) => ({ ...f, due_at: e.target.value }))}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

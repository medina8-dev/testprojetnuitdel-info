import { createContext, useCallback, useContext, useMemo, useState } from "react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = "info", title = "") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-4), { id, message, type, title }]);
    setTimeout(() => removeToast(id), 4500);
  }, [removeToast]);

  const value = useMemo(
    () => ({
      toasts,
      removeToast,
      notifySuccess: (msg, title = "Succès") => addToast(msg, "success", title),
      notifyError: (msg, title = "Erreur") => addToast(msg, "error", title),
      notifyWarning: (msg, title = "Vigilance") => addToast(msg, "warning", title),
      notifyInfo: (msg, title = "Information") => addToast(msg, "info", title),
    }),
    [toasts, removeToast, addToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item toast-${t.type}`}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {t.title && (
                <div style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--sable-100)" }}>
                  {t.title}
                </div>
              )}
              <div style={{ fontSize: "0.85rem", color: "var(--texte-secondaire)" }}>
                {t.message}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => removeToast(t.id)}
              aria-label="Fermer la notification"
              style={{ padding: "2px 7px" }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast doit être utilisé dans ToastProvider");
  return ctx;
}

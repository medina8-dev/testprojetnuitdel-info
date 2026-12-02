import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, {
  clearStoredSession,
  extractApiError,
  getStoredTokens,
  getStoredUser,
  setStoredSession,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getStoredTokens().access));

  const refreshProfile = useCallback(async () => {
    const { access } = getStoredTokens();
    if (!access) {
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get("/auth/me/");
      setUser(data);
      setStoredSession({ user: data });
      return data;
    } catch {
      clearStoredSession();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
    const onExpired = () => {
      clearStoredSession();
      setUser(null);
    };
    window.addEventListener("explorer-assist:session-expired", onExpired);
    return () => window.removeEventListener("explorer-assist:session-expired", onExpired);
  }, [refreshProfile]);

  const login = useCallback(async (username, password) => {
    try {
      const { data } = await api.post("/auth/token/", { username, password });
      setStoredSession({
        access: data.access,
        refresh: data.refresh,
        user: data.user,
      });
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (error) {
      return {
        ok: false,
        error: extractApiError(error, "Identifiants invalides."),
      };
    }
  }, []);

  const register = useCallback(async (payload) => {
    try {
      await api.post("/auth/register/", payload);
      return await login(payload.username, payload.password);
    } catch (error) {
      return {
        ok: false,
        error: extractApiError(error, "Impossible de créer le compte."),
      };
    }
  }, [login]);

  const logout = useCallback(() => {
    clearStoredSession();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isControlCenter: Boolean(user?.is_control_center),
      login,
      register,
      logout,
      refreshProfile,
    }),
    [user, loading, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return ctx;
}

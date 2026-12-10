import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  AUTH_UNAUTHORIZED_EVENT,
  fetchCurrentUser,
  getAccessToken,
  loginAccount,
  setAccessToken,
  signupAccount,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!getAccessToken()) {
        if (active) setLoading(false);
        return;
      }
      try {
        const profile = await fetchCurrentUser();
        if (active) setUser(profile);
      } catch {
        setAccessToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      async signup(payload) {
        const result = await signupAccount(payload);
        setAccessToken(result.access_token);
        setUser(result.user);
        return result.user;
      },
      async login(payload) {
        const result = await loginAccount(payload);
        setAccessToken(result.access_token);
        setUser(result.user);
        return result.user;
      },
      logout() {
        setAccessToken(null);
        setUser(null);
      },
    }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}

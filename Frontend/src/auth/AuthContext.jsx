import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { authApi } from "./authApi.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState("checking");
  const [user, setUser] = useState(null);
  const [sessionError, setSessionError] = useState("");
  const sessionRequest = useRef(null);

  const checkSession = useCallback(() => {
    if (sessionRequest.current) return sessionRequest.current;
    setStatus("checking");
    setSessionError("");

    const check = (async () => {
      try {
        const profile = await authApi.profile();
        setUser(profile);
        setStatus("authenticated");
        return profile;
      } catch (error) {
        if (error.status === 401) {
          setUser(null);
          setStatus("unauthenticated");
          return null;
        }

        setSessionError(error.message || "Could not check your session.");
        setStatus("error");
        return null;
      }
    })();

    sessionRequest.current = check;
    check.finally(() => {
      if (sessionRequest.current === check) sessionRequest.current = null;
    });
    return check;
  }, []);

  useEffect(() => { checkSession(); }, [checkSession]);

  const login = useCallback(async (credentials) => {
    const result = await authApi.login(credentials);
    setUser({ name: result.name, email: result.email, age: result.age, usage: result.usage });
    setSessionError("");
    setStatus("authenticated");
    return result;
  }, []);

  const signup = useCallback(async (details) => {
    const result = await authApi.signup(details);
    // Signup also sets the backend's HttpOnly token cookie.
    setUser({ name: result.name, email: result.email, age: result.age });
    setSessionError("");
    setStatus("authenticated");
    return result;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  const expireSession = useCallback(() => {
    setUser(null);
    setStatus("unauthenticated");
  }, []);

  return (
    <AuthContext.Provider value={{ status, user, sessionError, checkSession, login, signup, logout, expireSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}


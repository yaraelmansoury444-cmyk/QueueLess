import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only wait for /auth/me if a token was saved earlier.
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem("token")));

  // On page load, if a token is saved, ask the back end who it belongs to.
  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    api("/auth/me")
      .then((data) => setUser(data.user))
      .catch((err) => {
        // Only forget the token if the server says it is invalid (401).
        // A network error (server not started yet) should not log the user out.
        if (err.status === 401) localStorage.removeItem("token");
      })
      .finally(() => setLoading(false));
  }, []);

  function saveSession({ token, user }) {
    localStorage.setItem("token", token);
    setUser(user);
  }

  async function login(email, password) {
    saveSession(await api("/auth/login", { method: "POST", body: { email, password } }));
  }

  async function register(fields) {
    saveSession(await api("/auth/register", { method: "POST", body: fields }));
  }

  function logout() {
    localStorage.removeItem("token");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

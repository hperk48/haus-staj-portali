import React, { createContext, useContext, useState, useCallback } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => ({
    token: localStorage.getItem("token") || null,
    rol: localStorage.getItem("rol") || null,
    stajyerId: localStorage.getItem("stajyerId") || null,
    mentorId: localStorage.getItem("mentorId") || null,
  }));

  // Giriş başarılı olduğunda çağrılır — hem state'i hem localStorage'ı günceller
  const girisYap = useCallback(({ token, rol, stajyerId, mentorId }) => {
    localStorage.setItem("token", token);
    localStorage.setItem("rol", rol);
    if (stajyerId) localStorage.setItem("stajyerId", stajyerId);
    if (mentorId) localStorage.setItem("mentorId", mentorId);

    setAuth({
      token,
      rol,
      stajyerId: stajyerId || null,
      mentorId: mentorId || null,
    });

    // Farklı bir hesaba geçişte eski verilerin ekranda kalmaması için sayfayı yenile
    window.location.reload();
  }, []);

  // Çıkış yapıldığında çağrılır — hem state'i hem localStorage'ı temizler
  const cikisYap = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("rol");
    localStorage.removeItem("stajyerId");
    localStorage.removeItem("mentorId");

    setAuth({ token: null, rol: null, stajyerId: null, mentorId: null });
  }, []);

  // Fetch/axios isteklerinde kullanılacak hazır header nesnesi
  const yetkiHeader = useCallback(() => {
    return { Authorization: `Bearer ${auth.token}` };
  }, [auth.token]);

  const girisYapilmisMi = !!auth.token;

  return (
    <AuthContext.Provider
      value={{ ...auth, girisYap, cikisYap, yetkiHeader, girisYapilmisMi }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Bileşenlerde kullanılacak kısayol hook'u
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth, AuthProvider içinde kullanılmalıdır.");
  }
  return context;
}

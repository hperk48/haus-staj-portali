import React, { useState, useEffect } from "react";

function TemaDegistirici() {
  const [karanlikMi, setKaranlikMi] = useState(
    () => localStorage.getItem("tema") === "karanlik",
  );

  useEffect(() => {
    if (karanlikMi) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("tema", "karanlik");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("tema", "aydinlik");
    }
  }, [karanlikMi]);

  return (
    <button
      onClick={() => setKaranlikMi(!karanlikMi)}
      title={karanlikMi ? "Aydınlık moda geç" : "Karanlık moda geç"}
      className="p-2 rounded-full hover:bg-[var(--color-bg-subtle)] transition-colors"
    >
      <span className="material-symbols-outlined text-[var(--color-text-primary)] text-[22px]">
        {karanlikMi ? "light_mode" : "dark_mode"}
      </span>
    </button>
  );
}

export default TemaDegistirici;

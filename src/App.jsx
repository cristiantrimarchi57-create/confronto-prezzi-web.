import React, { useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "https://TUO-BACKEND.onrender.com";

export default function App() {
  const [ean, setEan] = useState("8001234567890");
  const [offers, setOffers] = useState([]);
  const [status, setStatus] = useState("");

  async function handleSearch(e) {
    e.preventDefault();
    setStatus("Caricamento...");
    try {
      const res = await fetch(`${API_BASE}/api/v1/products/${encodeURIComponent(ean)}/compare`);

      const data = await res.json();
      setOffers(Array.isArray(data) ? data : data.offers || []);
      setStatus("");
    } catch {
      setStatus("Errore nel caricamento offerte.");
    }
  }

  async function handleClickOffer(offer) {
    try {
      await fetch(`${API_BASE}/api/v1/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type: "CLICK",
          ean,
          supermarket_id: offer.supermarket_id
        })
      });
    } catch {
      // ignora errore di rete sul tracciamento
    }
  }

  return (
    <main style={{ maxWidth: 720, margin: "40px auto", fontFamily: "sans-serif", padding: 16 }}>
      <h1>Confronto Prezzi & Retail Media</h1>
      <form onSubmit={handleSearch} style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <input value={ean} onChange={(e) => setEan(e.target.value)} style={{ flex: 1, padding: 10 }} />
        <button type="submit" style={{ padding: "10px 16px" }}>Cerca</button>
      </form>
      {status && <p>{status}</p>}
      {offers.map((o, i) => {
        const supermarketName =
          [o.chain_name, o.store_name].filter(Boolean).join(" - ") ||
          `Supermercato #${o.supermarket_id}`;

        return (
          <div key={i} style={{ border: "1px solid #444", padding: 12, marginBottom: 10, borderRadius: 8 }}>
            <strong>{supermarketName}</strong>
            {o.city ? ` (${o.city})` : ""} — € {Number(o.price).toFixed(2)}
            <div style={{ marginTop: 8 }}>
              <button onClick={() => handleClickOffer(o)}>Vai all'offerta</button>
            </div>
          </div>
        );
      })}
    </main>
  );
}

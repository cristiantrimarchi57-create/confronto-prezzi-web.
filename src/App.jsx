import React, { useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "https://TUO-BACKEND.onrender.com";

export default function App() {
  const [query, setQuery] = useState("pasta");
  const [results, setResults] = useState([]);
  const [product, setProduct] = useState(null);
  const [offers, setOffers] = useState([]);
  const [status, setStatus] = useState("");

  async function loadComparison(eanValue) {
    setStatus("Caricamento offerte...");
    setProduct(null);
    setOffers([]);
    try {
      const res = await fetch(`${API_BASE}/api/v1/products/${encodeURIComponent(eanValue)}/compare`);
      if (!res.ok) {
        setStatus("Offerte non trovate per questo prodotto.");
        return;
      }
      const data = await res.json();
      setProduct(data.product || null);
      setOffers(Array.isArray(data) ? data : data.offers || []);
      setStatus("");
    } catch {
      setStatus("Errore nel caricamento offerte.");
    }
  }

  async function handleSearch(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setStatus("Scrivi almeno 2 caratteri.");
      return;
    }

    setStatus("Ricerca prodotti...");
    setResults([]);
    setProduct(null);
    setOffers([]);

    try {
      const res = await fetch(`${API_BASE}/api/v1/products/search?q=${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        setStatus("Errore durante la ricerca.");
        return;
      }
      const items = await res.json();
      if (!Array.isArray(items) || items.length === 0) {
        setStatus("Nessun prodotto trovato.");
        return;
      }

      setResults(items);
      setStatus("");

      if (items.length === 1 && items[0].ean) {
        await loadComparison(items[0].ean);
      }
    } catch {
      setStatus("Errore di rete durante la ricerca.");
    }
  }

  async function handleClickOffer(offer) {
    const eanForEvent = product?.ean || query.trim();
    try {
      await fetch(`${API_BASE}/api/v1/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type: "CLICK",
          ean: eanForEvent,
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
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca per nome prodotto (es. pasta, latte)..."
          style={{ flex: 1, padding: 10 }}
        />
        <button type="submit" style={{ padding: "10px 16px" }}>Cerca</button>
      </form>
      {status && <p>{status}</p>}

      {results.length > 1 && (
        <section style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 16, marginBottom: 8 }}>Prodotti trovati</h2>
          {results.map((item) => (
            <div
              key={item.id || item.ean}
              style={{
                border: "1px solid #ccc",
                padding: 10,
                marginBottom: 8,
                borderRadius: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12
              }}
            >
              <div>
                <strong>{item.name}</strong>
                <div style={{ fontSize: 13, color: "#555" }}>
                  {[item.brand, item.category, item.unit_label].filter(Boolean).join(" • ")}
                </div>
              </div>
              <button onClick={() => loadComparison(item.ean)}>Confronta</button>
            </div>
          ))}
        </section>
      )}

      {product && (
        <section style={{ background: "#f5f5f5", padding: 16, borderRadius: 8, marginBottom: 20 }}>
          <h2 style={{ margin: "0 0 6px 0" }}>{product.name}</h2>
          <p style={{ margin: 0, color: "#444" }}>
            {[product.brand, product.category, product.unit_label].filter(Boolean).join(" • ")}
          </p>
        </section>
      )}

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

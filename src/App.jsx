import React, { useState } from "react";

const API_BASE = import.meta.env.VITE_API_URL || "https://TUO-BACKEND.onrender.com";
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

async function queryLatestPrices(params) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Configura VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY su Vercel.");
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/latest_prices?${params}`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Errore Supabase (${res.status})`);
  }
  return res.json();
}

export default function App() {
  const [query, setQuery] = useState("spaghetti");
  const [results, setResults] = useState([]);
  const [product, setProduct] = useState(null);
  const [offers, setOffers] = useState([]);
  const [status, setStatus] = useState("");

  async function loadComparison(eanValue) {
    setStatus("Caricamento offerte...");
    setProduct(null);
    setOffers([]);
    try {
      const rows = await queryLatestPrices(
        `select=*&ean=eq.${encodeURIComponent(eanValue)}&order=price_per_unit.asc.nullslast`
      );
      if (!rows.length) {
        setStatus("Offerte non trovate per questo prodotto.");
        return;
      }
      setProduct(rows[0]);
      setOffers(rows);
      setStatus("");
    } catch (err) {
      setStatus(err.message || "Errore nel caricamento offerte.");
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
      const filter = `or=(name.ilike.*${encodeURIComponent(trimmed)}*,brand.ilike.*${encodeURIComponent(trimmed)}*,ean.eq.${encodeURIComponent(trimmed)})`;
      const rows = await queryLatestPrices(
        `select=*&${filter}&order=brand.asc.nullslast,name.asc,price_per_unit.asc.nullslast`
      );

      if (!rows.length) {
        setStatus("Nessun prodotto trovato.");
        return;
      }

      const byEan = new Map();
      for (const row of rows) {
        if (!byEan.has(row.ean)) {
          byEan.set(row.ean, row);
        }
      }
      const uniqueProducts = Array.from(byEan.values());

      setResults(uniqueProducts);
      setStatus("");

      if (uniqueProducts.length === 1 && uniqueProducts[0].ean) {
        await loadComparison(uniqueProducts[0].ean);
      }
    } catch (err) {
      setStatus(err.message || "Errore di rete durante la ricerca.");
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
          supermarket_id: offer.supermarket_id,
        }),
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
          placeholder="Cerca per nome, marca o EAN (es. barilla, pasta, latte)..."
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
              key={item.ean}
              style={{
                border: "1px solid #ccc",
                padding: 10,
                marginBottom: 8,
                borderRadius: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div>
                <strong>{item.name}</strong>
                <div style={{ fontSize: 13, color: "#555" }}>
                  {[item.brand, item.unit_label, `EAN: ${item.ean}`].filter(Boolean).join(" • ")}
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
            {[product.brand, product.unit_label, product.kcal_100g ? `${product.kcal_100g} kcal/100g` : null]
              .filter(Boolean)
              .join(" • ")}
          </p>
        </section>
      )}

      {offers.map((o, i) => {
        const supermarketName =
          o.supermarket_name ||
          [o.chain_name, o.store_name].filter(Boolean).join(" - ") ||
          `Supermercato #${o.supermarket_id}`;

        return (
          <div key={i} style={{ border: "1px solid #444", padding: 12, marginBottom: 10, borderRadius: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <strong>{supermarketName}</strong>
                {o.city ? ` (${o.city})` : ""}
                {o.is_promo && (
                  <span
                    style={{
                      marginLeft: 8,
                      padding: "2px 6px",
                      fontSize: 11,
                      fontWeight: "bold",
                      background: "#d32f2f",
                      color: "#fff",
                      borderRadius: 4,
                    }}
                  >
                    PROMO
                  </span>
                )}
              </div>
              <strong>€ {Number(o.price).toFixed(2)}</strong>
            </div>

            <div style={{ fontSize: 13, color: "#555", marginTop: 4 }}>
              {o.price_per_unit != null ? `€ ${Number(o.price_per_unit).toFixed(2)} / unità` : "Prezzo unitario n.d."}
              {o.recorded_at ? ` • Aggiornato: ${new Date(o.recorded_at).toLocaleDateString("it-IT")}` : ""}
            </div>

            <div style={{ marginTop: 8 }}>
              <button onClick={() => handleClickOffer(o)}>Vai all'offerta</button>
            </div>
          </div>
        );
      })}
    </main>
  );
}


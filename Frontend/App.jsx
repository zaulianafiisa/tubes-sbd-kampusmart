import { useEffect, useState } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

export default function App() {
  const [user, setUser] = useState(null);
  const [loginForm, setLoginForm] = useState({ username: "op_kasir1", password: "" });
  const [authMsg, setAuthMsg] = useState("");

  // Paginasi & filter order_items (1 juta baris)
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalRows, setTotalRows] = useState(0);
  const [q, setQ] = useState("");
  const pageSize = 15;

  // Master produk & checkout
  const [products, setProducts] = useState([]);
  const [newProd, setNewProd] = useState({ category_id: 1, sku: "", product_name: "", price: 15000, stock: 50 });
  const [checkoutCart, setCheckoutCart] = useState({ product_id: 1, quantity: 1 });
  const [checkoutMsg, setCheckoutMsg] = useState("");

  // Laporan
  const [report, setReport] = useState({ counts: {}, monthly: [], topProducts: [] });

  async function handleLogin(e) {
    e.preventDefault();
    setAuthMsg("");
    const res = await fetch(`${API}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loginForm),
    });
    const data = await res.json();
    if (!res.ok) return setAuthMsg(data.message || "Login gagal");
    setUser(data);
  }

  async function loadOrderItems(targetPage = page, search = q) {
    const params = new URLSearchParams({ page: targetPage, pageSize, q: search });
    const res = await fetch(`${API}/order-items?${params}`);
    const data = await res.json();
    if (res.ok) {
      setItems(data.data || []);
      setTotalRows(Number(data.total || 0));
      setPage(data.page);
    }
  }

  async function loadProducts() {
    const res = await fetch(`${API}/products?limit=25`);
    const data = await res.json();
    if (res.ok) setProducts(data.data || []);
  }

  async function loadReport() {
    const res = await fetch(`${API}/reports/summary`);
    const data = await res.json();
    if (res.ok) setReport(data);
  }

  async function handleAddProduct(e) {
    e.preventDefault();
    const res = await fetch(`${API}/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newProd),
    });
    const data = await res.json();
    alert(data.message);
    if (res.ok) {
      setNewProd({ ...newProd, sku: "", product_name: "" });
      loadProducts();
      loadReport();
    }
  }

  async function handleDeleteProduct(id) {
    const res = await fetch(`${API}/products/${id}`, { method: "DELETE" });
    const data = await res.json();
    alert(data.message);
    if (res.ok) loadProducts();
  }

  async function handleCheckout(e) {
    e.preventDefault();
    const res = await fetch(`${API}/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: user?.user_id || 2,
        items: [checkoutCart],
      }),
    });
    const data = await res.json();
    setCheckoutMsg(data.message);
    if (res.ok) {
      loadProducts();
      loadOrderItems(1, q);
      loadReport();
    }
  }

  useEffect(() => {
    loadOrderItems(1, "");
    loadProducts();
    loadReport();
  }, []);

  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 1120, margin: "0 auto", padding: 24 }}>
      <h1>KampusMart SBD — Client App</h1>

      {/* Login */}
      <section style={{ border: "1px solid #ddd", padding: 16, borderRadius: 8, marginBottom: 20 }}>
        <h2>1. Login Pengguna</h2>
        {user ? (
          <div>
            Masuk sebagai <strong>{user.full_name}</strong> ({user.username}) — Role: <strong>{user.role}</strong> | Telp: {user.phone}{" "}
            <button onClick={() => setUser(null)}>Logout</button>
          </div>
        ) : (
          <form onSubmit={handleLogin} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              placeholder="username"
              value={loginForm.username}
              onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
            />
            <input
              type="password"
              placeholder="password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
            />
            <button type="submit">Login</button>
            {authMsg && <span style={{ color: "crimson" }}>{authMsg}</span>}
          </form>
        )}
      </section>

      {/* Ringkasan & Laporan */}
      <section style={{ border: "1px solid #ddd", padding: 16, borderRadius: 8, marginBottom: 20 }}>
        <h2>2. Ringkasan Data & Top 10 Produk</h2>
        <p>
          Products: <strong>{Number(report.counts?.total_products || 0).toLocaleString()}</strong> | Orders:{" "}
          <strong>{Number(report.counts?.total_orders || 0).toLocaleString()}</strong> | Order Items:{" "}
          <strong>{Number(report.counts?.total_order_items || 0).toLocaleString()}</strong>
        </p>
        <table border="1" cellPadding="6" cellSpacing="0" width="100%">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Produk</th>
              <th>Terjual</th>
              <th>Total Omzet</th>
            </tr>
          </thead>
          <tbody>
            {(report.topProducts || []).map((t) => (
              <tr key={t.product_id}>
                <td>{t.sku}</td>
                <td>{t.product_name}</td>
                <td>{Number(t.total_terjual).toLocaleString()}</td>
                <td>Rp {Number(t.total_omzet).toLocaleString("id-ID")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Checkout Transaksi Multi-Tabel */}
      <section style={{ border: "1px solid #ddd", padding: 16, borderRadius: 8, marginBottom: 20 }}>
        <h2>3. Checkout (Transaksi Multi-Tabel)</h2>
        <form onSubmit={handleCheckout} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select
            value={checkoutCart.product_id}
            onChange={(e) => setCheckoutCart({ ...checkoutCart, product_id: Number(e.target.value) })}
          >
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                #{p.product_id} — {p.product_name} (Stok: {p.stock}, Rp {Number(p.price).toLocaleString("id-ID")})
              </option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            value={checkoutCart.quantity}
            onChange={(e) => setCheckoutCart({ ...checkoutCart, quantity: Number(e.target.value) })}
            style={{ width: 80 }}
          />
          <button type="submit">Proses Checkout</button>
          {checkoutMsg && <span>{checkoutMsg}</span>}
        </form>
      </section>

      {/* CRUD Produk */}
      <section style={{ border: "1px solid #ddd", padding: 16, borderRadius: 8, marginBottom: 20 }}>
        <h2>4. CRUD Master Produk</h2>
        <form onSubmit={handleAddProduct} style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <input
            type="number"
            min="1"
            placeholder="Cat ID"
            value={newProd.category_id}
            onChange={(e) => setNewProd({ ...newProd, category_id: Number(e.target.value) })}
            style={{ width: 70 }}
          />
          <input
            placeholder="SKU unik"
            value={newProd.sku}
            onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
            required
          />
          <input
            placeholder="Nama produk"
            value={newProd.product_name}
            onChange={(e) => setNewProd({ ...newProd, product_name: e.target.value })}
            required
          />
          <input
            type="number"
            placeholder="Harga"
            value={newProd.price}
            onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })}
            style={{ width: 110 }}
            required
          />
          <input
            type="number"
            placeholder="Stok"
            value={newProd.stock}
            onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })}
            style={{ width: 80 }}
            required
          />
          <button type="submit">Tambah</button>
        </form>
        <table border="1" cellPadding="6" cellSpacing="0" width="100%">
          <thead>
            <tr>
              <th>ID</th>
              <th>SKU</th>
              <th>Nama</th>
              <th>Harga</th>
              <th>Stok</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.product_id}>
                <td>{p.product_id}</td>
                <td>{p.sku}</td>
                <td>{p.product_name}</td>
                <td>Rp {Number(p.price).toLocaleString("id-ID")}</td>
                <td>{p.stock}</td>
                <td>
                  <button onClick={() => handleDeleteProduct(p.product_id)}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Pencarian & Paginasi Tabel Besar (order_items) */}
      <section style={{ border: "1px solid #ddd", padding: 16, borderRadius: 8 }}>
        <h2>5. Pencarian & Paginasi Order Items ({totalRows.toLocaleString()} baris)</h2>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input
            placeholder="Cari produk, SKU, atau order_code..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button onClick={() => loadOrderItems(1, q)}>Cari</button>
        </div>

        <table border="1" cellPadding="6" cellSpacing="0" width="100%">
          <thead>
            <tr>
              <th>ID</th>
              <th>Order</th>
              <th>SKU</th>
              <th>Produk</th>
              <th>Qty</th>
              <th>Subtotal</th>
              <th>Waktu</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.order_item_id}>
                <td>{it.order_item_id}</td>
                <td>{it.order_code}</td>
                <td>{it.sku}</td>
                <td>{it.product_name}</td>
                <td>{it.quantity}</td>
                <td>Rp {Number(it.subtotal).toLocaleString("id-ID")}</td>
                <td>{String(it.ordered_at).slice(0, 19).replace("T", " ")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12 }}>
          <button disabled={page <= 1} onClick={() => loadOrderItems(page - 1, q)}>
            Prev
          </button>
          <span>
            Halaman {page} dari {totalPages.toLocaleString()}
          </span>
          <button disabled={page >= totalPages} onClick={() => loadOrderItems(page + 1, q)}>
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
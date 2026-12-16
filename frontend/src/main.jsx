import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";

// Los datos del servidor se cargan por medio de la API. No guardo contraseñas en el navegador.
let csrf = "";
async function api(path, method = "GET", body) {
  const response = await fetch("/api/" + path, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "No se pudo completar la operación.");
  return result;
}

const modules = [
  ["catalog", "Catálogo", "◈"],
  ["products", "Inventario", "▤"],
  ["factions", "Facciones", "⚜"],
  ["categories", "Categorías", "▦"],
  ["customers", "Clientes", "♙"],
  ["orders", "Pedidos", "▧"],
  ["squads", "Escuadrones", "✥"],
  ["audit", "Bitácora", "◷"],
];
const currency = (n) =>
  Number(n).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const names = {
  products: "Miniaturas",
  factions: "Facciones",
  categories: "Categorías",
  customers: "Clientes",
};

// Las ilustraciones se guardan en public/art. El inventario conserva sus propios datos.
const artById = {
  1: ["yeoman", "Prussian Yeomen"],
  2: ["castigator", "Castigators"],
  3: ["medic", "Prussian Combat Medic"],
  4: ["pilgrim", "Leper-Pilgrims of the Sacred Affliction"],
  5: ["nun", "Stigmatic Nuns"],
  6: ["sniper", "Sniper Priests"],
  7: ["raider", "Heretic Raiders"],
  8: ["captain", "Heretic Captains"],
  9: ["anointed", "Anointed of the Heretic Naval Raiders"],
};

function artFor(product) {
  return artById[product?.id] || ["necropolis", "The Steel Necropolis"];
}

function ProductArt({ product, className = "" }) {
  const [file, title] = artFor(product);
  return (
    <img
      className={"lore-art " + className}
      src={"/art/" + file + ".webp"}
      alt={title}
      title={title}
      loading="lazy"
    />
  );
}

const moduleArt = {
  products: "necropolis",
  factions: "pilgrim",
  categories: "sword",
  customers: "altar",
  orders: "yeoman",
  squads: "captain",
  audit: "serpent",
};

function ModuleBanner({ page }) {
  if (page === "catalog") return null;
  return (
    <div
      className="module-banner"
      style={{
        backgroundImage:
          "linear-gradient(90deg,#161413 0%,#16141399 45%,#16141322 100%),url(/art/" +
          moduleArt[page] +
          ".webp)",
      }}
    >
      <span className="banner-ornament">✥</span>
    </div>
  );
}

function Login({ onLogin }) {
  const [user, setUser] = useState("admin"),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await api("login", "POST", { username: user, password });
      csrf = d.csrf;
      onLogin(d.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <section className="login-art">
        <div className="login-brand">
          <span className="mark">✥</span>
          <small> ARCHIVO DE COLECCIÓN</small>
        </div>
        <div className="login-title">
          <img
            className="login-illustration"
            src="/art/pilgrim.webp"
            alt="Leper-Pilgrims of the Sacred Affliction"
          />
          <p className="eyebrow">EST. 1914</p>
          <h1>
            TRENCH
            <br />
            ARCHIVE
          </h1>
          <div className="rule" />
          <p></p>
        </div>
        <small className="edition">Arte: Trench Crusade</small>
      </section>
      <section className="login-form">
        <div>
          <p className="eyebrow">ACCESO AL ARCHIVO</p>
          <h2>Iniciar sesión</h2>
          <p className="muted">Ingresa tus credenciales.</p>
          <form onSubmit={submit}>
            <label>
              Usuario
              <input
                className="form-control"
                autoComplete="username"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                required
                maxLength="60"
              />
            </label>
            <label>
              Contraseña
              <input
                type="password"
                autoComplete="current-password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            {error && (
              <div role="alert" className="notice">
                {error}
              </div>
            )}
            <button className="gold w-100" disabled={busy}>
              {busy ? "Verificando…" : "Entrar al archivo"} <span>→</span>
            </button>
          </form>
          <p className="footnote">Proyecto académico independiente · 2026</p>
        </div>
      </section>
    </main>
  );
}

function App() {
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [page, setPage] = useState("catalog"),
    [all, setAll] = useState({}),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState(""),
    [modal, setModal] = useState(null);
  const [cart, setCart] = useState([]),
    [customer, setCustomer] = useState(""),
    [squadName, setSquadName] = useState(""),
    [faction, setFaction] = useState(""),
    [budget, setBudget] = useState(200),
    [squadLines, setSquadLines] = useState([]);
  useEffect(() => {
    api("session")
      .then((d) => {
        csrf = d.csrf;
        setUser(d.user);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  async function load() {
    try {
      const keys = [
        "products",
        "categories",
        "factions",
        "customers",
        "orders",
        "squads",
        "audit",
      ];
      const vals = await Promise.all(keys.map((k) => api(k)));
      setAll(Object.fromEntries(keys.map((k, i) => [k, vals[i]])));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    if (user) load();
  }, [user]);
  const products = all.products || [],
    factions = all.factions || [],
    categories = all.categories || [],
    customers = all.customers || [];
  const lookup = (key, id) =>
    (all[key] || []).find((x) => x.id === Number(id))?.name || "—";
  const total = cart.reduce(
    (sum, l) =>
      sum +
      (products.find((p) => p.id === l.product_id)?.price || 0) * l.quantity,
    0,
  );
  const points = squadLines.reduce(
    (sum, l) =>
      sum +
      (products.find((p) => p.id === l.product_id)?.points || 0) * l.quantity,
    0,
  );

  function navigate(p) {
    setPage(p);
    setSearch("");
    setFilter("");
    setError("");
    setMessage("");
    if (p === "audit") load();
  }
  async function action(fn, success) {
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(success);
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }
  function edit(kind, item) {
    setModal({
      kind,
      item: item
        ? { ...item }
        : {
            name: "",
            description: "",
            email: "",
            faction_id: factions[0]?.id || "",
            category_id: categories[0]?.id || "",
            price: 0,
            stock: 0,
            points: 1,
          },
    });
  }
  async function save(e) {
    e.preventDefault();
    const { kind, item } = modal;
    const d = { name: item.name };
    if (kind === "customers") d.email = item.email;
    if (kind === "factions") d.description = item.description;
    if (kind === "products")
      Object.assign(d, {
        description: item.description,
        price: Number(item.price),
        stock: Number(item.stock),
        points: Number(item.points),
        faction_id: Number(item.faction_id),
        category_id: Number(item.category_id),
      });
    if (
      await action(
        () =>
          api(
            kind + (item.id ? "/" + item.id : ""),
            item.id ? "PUT" : "POST",
            d,
          ),
        "Registro guardado.",
      )
    )
      setModal(null);
  }
  function addLine(setter, id) {
    setter((old) =>
      old.some((l) => l.product_id === id)
        ? old.map((l) =>
            l.product_id === id ? { ...l, quantity: l.quantity + 1 } : l,
          )
        : [...old, { product_id: id, quantity: 1 }],
    );
  }
  function linesView(lines, setter, field) {
    return lines.length ? (
      lines.map((l) => (
        <div className="line-item" key={l.product_id}>
          <ProductArt
            product={products.find((p) => p.id === l.product_id)}
            className="thumb"
          />
          <div>
            {lookup("products", l.product_id)}
            <small>
              {field === "points"
                ? products.find((p) => p.id === l.product_id)?.points + " pts"
                : currency(
                    products.find((p) => p.id === l.product_id)?.price || 0,
                  )}
            </small>
          </div>
          <input
            aria-label="Cantidad"
            type="number"
            min="1"
            max="50"
            value={l.quantity}
            onChange={(e) =>
              setter((old) =>
                old.map((x) =>
                  x.product_id === l.product_id
                    ? {
                        ...x,
                        quantity: Math.max(1, Number(e.target.value) || 1),
                      }
                    : x,
                ),
              )
            }
          />
          <button
            className="icon-btn"
            aria-label="Quitar"
            onClick={() =>
              setter((old) => old.filter((x) => x.product_id !== l.product_id))
            }
          >
            ×
          </button>
        </div>
      ))
    ) : (
      <p className="muted">No hay miniaturas seleccionadas.</p>
    );
  }
  if (!ready) return <main className="loading">TRENCH ARCHIVE</main>;
  if (!user) return <Login onLogin={setUser} />;
  const rows = (all[page] || []).filter((x) =>
    JSON.stringify(x).toLowerCase().includes(search.toLowerCase()),
  );
  const productsShown = products.filter(
    (p) =>
      (!filter || String(p.faction_id) === filter) &&
      (p.name + " " + (artById[p.id]?.[1] || ""))
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <span>✥</span>
          <div>
            TRENCH
            <br />
            <b>ARCHIVE</b>
            <small>1914 / REGISTRO</small>
          </div>
        </div>
        <div className="navlabel">COLECCIÓN</div>
        {modules.map(([id, label, icon]) => (
          <button
            key={id}
            className={"navbtn " + (page === id ? "selected" : "")}
            onClick={() => navigate(id)}
          >
            <span>{icon}</span>
            {label}
            {id === "orders" && cart.length > 0 && <i>{cart.length}</i>}
          </button>
        ))}
        <div className="sidebar-end">
          <small>SESION LOCAL</small>
          <div>{user}</div>
          <button
            onClick={async () => {
              try {
                await api("logout", "POST");
              } finally {
                setUser(null);
                csrf = "";
              }
            }}
          >
            Cerrar sesión ↗
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <span>
            ARCHIVO / {modules.find((m) => m[0] === page)?.[1].toUpperCase()}
          </span>
          <span className="online">
            <i /> Conectado
          </span>
        </header>
        <div className="content" key={page}>
          <ModuleBanner page={page} />
          {error && (
            <div className="notice" role="alert">
              {error}
              <button onClick={() => setError("")}>×</button>
            </div>
          )}
          {message && (
            <div className="notice success">
              {message}
              <button onClick={() => setMessage("")}>×</button>
            </div>
          )}
          {page === "catalog" ? (
            <>
              <section className="hero">
                <div>
                  <p className="eyebrow">COLECCIÓN / VOL. I</p>
                  <h1>Reliquias del frente</h1>
                  <p>
                    Consulta las facciones y selecciona las miniaturas de tu
                    colección.
                  </p>
                  <button className="gold" onClick={() => navigate("squads")}>
                    Formar escuadrón →
                  </button>
                </div>
              </section>
              <div className="stats">
                {[
                  ["Miniaturas", products.length],
                  ["Facciones", factions.length],
                  ["Existencias", products.reduce((a, p) => a + p.stock, 0)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <small>{k}</small>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <div className="section-title">
                <div>
                  <p className="eyebrow">LORE / COLECCIÓN</p>
                  <h2>Catálogo</h2>
                </div>
                <div className="filters">
                  <input
                    className="form-control"
                    placeholder="Buscar miniatura"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <select
                    className="form-select"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Todas las facciones</option>
                    {factions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="catalog-grid">
                {productsShown.map((p) => (
                  <article className="product" key={p.id}>
                    <div className="product-art">
                      <span className="tag">
                        {lookup("categories", p.category_id)}
                      </span>
                      <ProductArt product={p} />
                      <small className="art-caption">
                        {lookup("factions", p.faction_id)}
                      </small>
                    </div>
                    <div className="product-info">
                      <h3>{artById[p.id] ? artFor(p)[1] : p.name}</h3>
                      <p>
                        {p.name} · {p.description}
                      </p>
                      <div className="product-meta">
                        <strong>{currency(p.price)}</strong>
                        <small>
                          {p.stock} disponibles · {p.points} pts
                        </small>
                      </div>
                      <button
                        className="outline-btn"
                        disabled={!p.stock}
                        onClick={() => {
                          addLine(setCart, p.id);
                          setMessage("Miniatura añadida al pedido.");
                        }}
                      >
                        Añadir al pedido +
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : names[page] ? (
            <>
              <div className="section-title">
                <div>
                  <p className="eyebrow">REGISTROS DEL ARCHIVO</p>
                  <h1>{names[page]}</h1>
                </div>
                <button className="gold" onClick={() => edit(page)}>
                  + Nuevo registro
                </button>
              </div>
              <div className="table-panel">
                <div className="table-top">
                  <input
                    className="form-control"
                    placeholder="Buscar registro…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <small>{rows.length} registros</small>
                </div>
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Nombre</th>
                        {page === "products" && (
                          <>
                            <th>Facción</th>
                            <th>Categoría</th>
                            <th>Precio</th>
                            <th>Stock</th>
                            <th>Puntos</th>
                          </>
                        )}
                        {page === "customers" && <th>Correo</th>}
                        {page === "factions" && <th>Descripción</th>}
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((p) => (
                        <tr key={p.id}>
                          <td>#{p.id}</td>
                          <td>
                            <div className="name-cell">
                              {page === "products" && (
                                <ProductArt product={p} className="thumb" />
                              )}
                              {page === "factions" && (
                                <img
                                  className="thumb lore-art"
                                  src={
                                    "/art/" +
                                    (["yeoman", "pilgrim", "raider"][
                                      p.id - 1
                                    ] || "necropolis") +
                                    ".webp"
                                  }
                                  alt=""
                                />
                              )}
                              {p.name}
                            </div>
                          </td>
                          {page === "products" && (
                            <>
                              <td>{lookup("factions", p.faction_id)}</td>
                              <td>{lookup("categories", p.category_id)}</td>
                              <td>{currency(p.price)}</td>
                              <td>{p.stock}</td>
                              <td>{p.points}</td>
                            </>
                          )}
                          {page === "customers" && <td>{p.email}</td>}
                          {page === "factions" && <td>{p.description}</td>}
                          <td>
                            <button
                              className="text-btn"
                              onClick={() => edit(page, p)}
                            >
                              Editar
                            </button>
                            <button
                              className="danger-btn"
                              onClick={() =>
                                setModal({ remove: true, kind: page, item: p })
                              }
                            >
                              Eliminar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : page === "orders" ? (
            <>
              <div className="section-title">
                <div>
                  <p className="eyebrow">REGISTRO COMERCIAL</p>
                  <h1>Pedidos</h1>
                </div>
                <button
                  className="outline-btn"
                  onClick={() => navigate("catalog")}
                >
                  Ver catálogo →
                </button>
              </div>
              <div className="split">
                <section className="panel">
                  <h2>Nuevo pedido</h2>
                  <label>
                    Cliente
                    <select
                      className="form-select"
                      value={customer}
                      onChange={(e) => setCustomer(e.target.value)}
                    >
                      <option value="">Seleccionar cliente</option>
                      {customers.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Miniatura
                    <select
                      className="form-select"
                      value=""
                      onChange={(e) => addLine(setCart, Number(e.target.value))}
                    >
                      <option value="">Agregar miniatura</option>
                      {products
                        .filter((p) => p.stock > 0)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {currency(p.price)}
                          </option>
                        ))}
                    </select>
                  </label>
                  {linesView(cart, setCart, "price")}
                  <div className="total">
                    Total <strong>{currency(total)}</strong>
                  </div>
                  <button
                    className="gold w-100"
                    disabled={!customer || !cart.length}
                    onClick={async () => {
                      if (
                        await action(
                          () =>
                            api("orders", "POST", {
                              customer_id: Number(customer),
                              lines: cart,
                            }),
                          "Pedido registrado.",
                        )
                      )
                        setCart([]);
                    }}
                  >
                    Registrar pedido
                  </button>
                </section>
                <section className="panel">
                  <h2>Historial</h2>
                  {(all.orders || []).map((o) => (
                    <article className="record" key={o.id}>
                      <div>
                        <strong>Pedido #{o.id}</strong>
                        <span className="pill">{o.status}</span>
                      </div>
                      <p>
                        {lookup("customers", o.customer_id)} ·{" "}
                        {currency(o.total)}
                      </p>
                      {o.lines.map((l) => (
                        <small className="history-line" key={l.id}>
                          <ProductArt
                            product={products.find(
                              (p) => p.id === l.product_id,
                            )}
                            className="thumb"
                          />
                          {l.quantity} × {lookup("products", l.product_id)}
                          <br />
                        </small>
                      ))}
                      {o.status === "Registrado" && (
                        <div>
                          <button
                            className="text-btn"
                            onClick={() =>
                              action(
                                () =>
                                  api("orders/" + o.id, "PUT", {
                                    status: "Completado",
                                  }),
                                "Pedido completado.",
                              )
                            }
                          >
                            Completar
                          </button>
                          <button
                            className="danger-btn"
                            onClick={() =>
                              action(
                                () =>
                                  api("orders/" + o.id, "PUT", {
                                    status: "Cancelado",
                                  }),
                                "Pedido cancelado; existencias devueltas.",
                              )
                            }
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </section>
              </div>
            </>
          ) : page === "squads" ? (
            <>
              <div className="section-title">
                <div>
                  <p className="eyebrow">ORDEN DE BATALLA</p>
                  <h1>Escuadrones</h1>
                </div>
              </div>
              <div className="split">
                <section className="panel">
                  <h2>Formar escuadrón</h2>
                  <label>
                    Nombre
                    <input
                      className="form-control"
                      value={squadName}
                      onChange={(e) => setSquadName(e.target.value)}
                    />
                  </label>
                  <label>
                    Facción
                    <select
                      className="form-select"
                      value={faction}
                      onChange={(e) => {
                        setFaction(e.target.value);
                        setSquadLines([]);
                      }}
                    >
                      <option value="">Seleccionar</option>
                      {factions.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Límite de puntos
                    <input
                      className="form-control"
                      type="number"
                      min="1"
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                    />
                  </label>
                  <label>
                    Miniaturas
                    <select
                      className="form-select"
                      value=""
                      disabled={!faction}
                      onChange={(e) =>
                        addLine(setSquadLines, Number(e.target.value))
                      }
                    >
                      <option value="">Agregar unidad</option>
                      {products
                        .filter((p) => p.faction_id === Number(faction))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} · {p.points} pts
                          </option>
                        ))}
                    </select>
                  </label>
                  {linesView(squadLines, setSquadLines, "points")}
                  <div className="total">
                    Puntos{" "}
                    <strong className={points > budget ? "over" : ""}>
                      {points} / {budget}
                    </strong>
                  </div>
                  <div className="meter">
                    <div
                      style={{
                        width:
                          Math.min(100, (points / Math.max(1, budget)) * 100) +
                          "%",
                        background: points > budget ? "#af514d" : "",
                      }}
                    />
                  </div>
                  <button
                    className="gold w-100 mt-3"
                    disabled={
                      !squadName ||
                      !faction ||
                      !squadLines.length ||
                      points > budget
                    }
                    onClick={async () => {
                      if (
                        await action(
                          () =>
                            api("squads", "POST", {
                              name: squadName,
                              faction_id: Number(faction),
                              budget,
                              lines: squadLines,
                            }),
                          "Escuadrón registrado.",
                        )
                      ) {
                        setSquadLines([]);
                        setSquadName("");
                      }
                    }}
                  >
                    Guardar escuadrón
                  </button>
                  <small className="muted d-block mt-3">
                    Puntos de demostración; no son reglas oficiales.
                  </small>
                </section>
                <section className="panel">
                  <h2>Escuadrones registrados</h2>
                  {(all.squads || []).map((s) => (
                    <article className="record" key={s.id}>
                      <div>
                        <strong>{s.name}</strong>
                        <span className="pill">
                          {s.total}/{s.budget} pts
                        </span>
                      </div>
                      <p>{lookup("factions", s.faction_id)}</p>
                      {s.lines.map((l) => (
                        <small className="history-line" key={l.id}>
                          <ProductArt
                            product={products.find(
                              (p) => p.id === l.product_id,
                            )}
                            className="thumb"
                          />
                          {l.quantity} × {lookup("products", l.product_id)}
                          <br />
                        </small>
                      ))}
                      <button
                        className="danger-btn"
                        onClick={() =>
                          setModal({ remove: true, kind: "squads", item: s })
                        }
                      >
                        Eliminar
                      </button>
                    </article>
                  ))}
                </section>
              </div>
            </>
          ) : (
            <>
              <div className="section-title">
                <div>
                  <p className="eyebrow">SEGURIDAD Y ACTIVIDAD</p>
                  <h1>Bitácora</h1>
                </div>
                <button className="outline-btn" onClick={load}>
                  Actualizar ↻
                </button>
              </div>
              <div className="table-panel">
                <div className="table-responsive">
                  <table>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Usuario</th>
                        <th>IP de conexión</th>
                        <th>Evento</th>
                        <th>Resultado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(all.audit || []).map((a) => (
                        <tr key={a.id}>
                          <td>{new Date(a.created).toLocaleString("es-MX")}</td>
                          <td>{a.username}</td>
                          <td>{a.ip}</td>
                          <td>{a.event}</td>
                          <td>
                            <span
                              className={"pill " + (!a.success ? "over" : "")}
                            >
                              {a.success ? "Correcto" : "Fallido"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
        <footer>
          Trench Archive · Proyecto académico no oficial ·{" "}
          <a
            href="https://www.trenchcrusade.com/lore/"
            target="_blank"
            rel="noreferrer"
          >
            Arte: Trench Crusade / Lore
          </a>
        </footer>
      </main>
      {modal && (
        <div className="overlay" onClick={() => setModal(null)}>
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="close" onClick={() => setModal(null)}>
              ×
            </button>
            {modal.remove ? (
              <>
                <h2>Eliminar registro</h2>
                <p>
                  ¿Eliminar {modal.item.name}? Esta acción no se puede deshacer.
                </p>
                {error && <p className="notice">{error}</p>}
                <button
                  className="gold"
                  onClick={async () => {
                    if (
                      await action(
                        () => api(modal.kind + "/" + modal.item.id, "DELETE"),
                        "Registro eliminado.",
                      )
                    )
                      setModal(null);
                  }}
                >
                  Confirmar eliminación
                </button>
              </>
            ) : (
              <form onSubmit={save}>
                {modal.kind === "products" && (
                  <ProductArt product={modal.item} className="modal-art" />
                )}
                <h2>
                  {modal.item.id ? "Editar" : "Nuevo"} · {names[modal.kind]}
                </h2>
                {error && <p className="notice">{error}</p>}
                {[
                  "name",
                  ...(modal.kind === "products"
                    ? [
                        "faction_id",
                        "category_id",
                        "price",
                        "stock",
                        "points",
                        "description",
                      ]
                    : modal.kind === "customers"
                      ? ["email"]
                      : modal.kind === "factions"
                        ? ["description"]
                        : []),
                ].map((k) => {
                  const label = {
                    name: "Nombre",
                    faction_id: "Facción",
                    category_id: "Categoría",
                    price: "Precio (MXN)",
                    stock: "Existencias",
                    points: "Puntos",
                    description: "Descripción",
                    email: "Correo electrónico",
                  }[k];
                  const change = (e) =>
                    setModal((m) => ({
                      ...m,
                      item: { ...m.item, [k]: e.target.value },
                    }));
                  return (
                    <label key={k}>
                      {label}
                      {k.endsWith("_id") ? (
                        <select
                          className="form-select"
                          value={modal.item[k]}
                          onChange={change}
                          required
                        >
                          <option value="">Seleccionar</option>
                          {(k === "faction_id" ? factions : categories).map(
                            (x) => (
                              <option key={x.id} value={x.id}>
                                {x.name}
                              </option>
                            ),
                          )}
                        </select>
                      ) : (
                        <input
                          className="form-control"
                          type={
                            k === "email"
                              ? "email"
                              : ["price", "stock", "points"].includes(k)
                                ? "number"
                                : "text"
                          }
                          step={k === "price" ? "0.01" : undefined}
                          min={k === "points" ? 1 : 0}
                          maxLength={k === "description" ? 300 : 100}
                          value={modal.item[k] ?? ""}
                          onChange={change}
                          required={k !== "description"}
                        />
                      )}
                    </label>
                  );
                })}
                <button className="gold w-100">Guardar registro</button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);

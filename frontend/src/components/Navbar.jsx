import { useAuth } from "../context/AuthContext";
import { useRestaurant } from "../context/RestaurantContext";
import { useNavigate, Link } from "react-router-dom";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { restaurantSlug } = useRestaurant();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate(restaurantSlug ? `/${restaurantSlug}/login` : "/login");
  };

  if (!user) return null;

  const isAdmin = user.nombre_rol === "Administrador";
  const isAdminCajero = isAdmin || user.nombre_rol === "Cajero";

  return (
    <nav style={styles.nav}>
      <Link to="/dashboard" style={styles.brand}>RestoPro</Link>
      <div style={styles.links}>
        <Link to="/dashboard" style={styles.link}>Dashboard</Link>
        {isAdmin && <Link to="/usuarios" style={styles.link}>Usuarios</Link>}
        <Link to="/pedidos" style={styles.link}>Pedidos</Link>
        <Link to="/menu" style={styles.link}>Menú</Link>
        {isAdminCajero && <Link to="/facturacion" style={styles.link}>Facturación</Link>}
      </div>
      <div style={styles.right}>
        <span style={styles.username}>{user.nombre}</span>
        <span style={styles.rol}>{user.nombre_rol}</span>
        <button onClick={handleLogout} style={styles.btn}>Cerrar sesión</button>
      </div>
    </nav>
  );
}

const styles = {
  nav: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "12px 24px", background: "#1a1a2e", color: "#fff",
  },
  brand: { fontWeight: "bold", fontSize: "1.2rem", color: "#fff", textDecoration: "none" },
  links: { display: "flex", gap: 20 },
  link: { color: "#ccc", textDecoration: "none", fontSize: "0.9rem" },
  right: { display: "flex", alignItems: "center", gap: 12 },
  username: { fontSize: "0.85rem", color: "#aaa" },
  rol: { background: "#16213e", padding: "4px 12px", borderRadius: 4, fontSize: "0.85rem" },
  btn: { background: "#e94560", color: "#fff", border: "none", padding: "6px 14px", borderRadius: 4, cursor: "pointer" },
};

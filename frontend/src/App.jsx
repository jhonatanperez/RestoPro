import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import RestaurantSlugWrapper from "./components/RestaurantSlugWrapper";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Usuarios from "./pages/Usuarios";
import Pedidos from "./pages/Pedidos";
import Mesas from "./pages/Mesas";
import Menu from "./pages/Menu";
import GestionMenu from "./pages/GestionMenu";
import Facturacion from "./pages/Facturacion";
import Permisos from "./pages/Permisos";
import Auditoria from "./pages/Auditoria";
import MiPerfil from "./pages/MiPerfil";
import PerfilRestaurante from "./pages/PerfilRestaurante";
import SuperAdmin from "./pages/SuperAdmin";
import SuperAdminDashboard from "./pages/SuperAdminDashboard";
import SolicitudesAdmin from "./pages/SolicitudesAdmin";
import FacturacionSaas from "./pages/FacturacionSaas";
import ActivarModulos from "./pages/ActivarModulos";
import Gastos from "./pages/Gastos";
import CampanasFechasEspeciales from "./pages/CampanasFechasEspeciales";
import RegistroPublico from "./pages/RegistroPublico";
import Clientes from "./pages/Clientes";

export default function App() {
  const { user } = useAuth();

  const home = user?.is_super_admin ? "/superadmin/dashboard" : "/login";

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/superadmin/dashboard" /> : <Login />} />
      <Route path="/:restaurant_slug/login" element={user ? <Navigate to={`/${window.location.pathname.split("/")[1]}/dashboard`} /> : <Login />} />
      <Route path="/:restaurant_slug/registro" element={<RegistroPublico />} />
      <Route path="/register" element={user ? <Navigate to={home} /> : <Register />} />

      <Route path="/:restaurant_slug" element={<RestaurantSlugWrapper />}>
        <Route path="dashboard" element={<Layout><Dashboard /></Layout>} />
        <Route path="usuarios" element={<Layout><Usuarios /></Layout>} />
        <Route path="pedidos" element={<Layout><Pedidos /></Layout>} />
        <Route path="mesas" element={<Layout><Mesas /></Layout>} />
        <Route path="menu" element={<Layout><Menu /></Layout>} />
        <Route path="gestion-menu" element={<Layout><GestionMenu /></Layout>} />
        <Route path="facturacion" element={<Layout><Facturacion /></Layout>} />
        <Route path="mi-perfil" element={<Layout><MiPerfil /></Layout>} />
        <Route path="restaurante/perfil" element={<Layout><PerfilRestaurante /></Layout>} />
        <Route path="permisos" element={<Layout><Permisos /></Layout>} />
        <Route path="admin/auditoria" element={<Layout><Auditoria /></Layout>} />
        <Route path="activar-modulos" element={<Layout><ActivarModulos /></Layout>} />
        <Route path="gastos" element={<Layout><Gastos /></Layout>} />
        <Route path="campanas" element={<Layout><CampanasFechasEspeciales /></Layout>} />
        <Route path="clientes" element={<Layout><Clientes /></Layout>} />
      </Route>

      <Route path="/superadmin/dashboard" element={<Layout><SuperAdminDashboard /></Layout>} />
      <Route path="/superadmin/clientes" element={<Layout><SuperAdmin /></Layout>} />
      <Route path="/superadmin/solicitudes" element={<Layout><SolicitudesAdmin /></Layout>} />
      <Route path="/superadmin/facturacion-saas" element={<Layout><FacturacionSaas /></Layout>} />
      <Route path="/admin/restaurantes" element={<Layout><SuperAdmin /></Layout>} />

      <Route path="*" element={<Navigate to={home} />} />
    </Routes>
  );
}

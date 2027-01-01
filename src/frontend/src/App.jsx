import { useEffect } from "react";
import "./App.css";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Footer from "./components/layout/Footer";
import Header from "./components/layout/Header";

import LandingPage from "./pages/LandingPage/LandingPage";
import Register from "./pages/Register/Register";
import Login from "./pages/Login/Login";
import ForgotPassword from "./pages/Login/ForgotPassword";
import ResetPassword from "./pages/Login/ResetPassword";
import LoggedRoute from "./components/Auth/LoggedRoute";
import GuestRoute from "./components/Auth/GuestRoute";
import AdminRoute from "./components/security/AdminRoute";

import Establishments from "./pages/User/Establishment/Establishments";
import EstablishmentDetails from "./pages/User/Establishment/EstablishmentDetails";
import "./feedback/feedback.css";
import Profile from "./pages/User/Profile/Profile";
import EditProfile from "./pages/User/Profile/EditProfile";
import UserProfile from "./pages/User/Profile/UserProfile";
import Settings from "./pages/User/Profile/Settings";

import Portfolio from "./pages/User/Portfolio/Portfolio";
import EditPortfolio from "./pages/User/Portfolio/EditPortfolio";
import EstablishmentEdit from "./pages/User/Establishment/EstablishmentEdit";
import EstablishmentRegister from "./pages/User/Establishment/EstablishmentRegister";
import EventRegister from "./pages/User/Establishment/EventRegister";
import EventEdit from "./pages/User/Establishment/EventEdit";
import EventDetails from "./pages/User/Establishment/EventDetails";
import PrivacyTerms from "./pages/Legal/PrivacyTerms";
import AboutUs from "./pages/AboutUs/AboutUs";
import Contact from "./pages/Contact/Contact";
import NotFound from "./pages/NotFound/NotFound";

import AdminLayout from "./pages/Admin/AdminLayout";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import AdminEstablishments from "./pages/Admin/AdminEstablishments";
import AdminUsers from "./pages/Admin/AdminUsers";
import AdminCatalogs from "./pages/Admin/AdminCatalogs";
import AdminSettings from "./pages/Admin/AdminSettings";
import { SiteSettingsProvider } from "./context/SiteSettingsContext";
import isLogged from "./components/utils/isLogged";

function EditPortfolioRedirect() {
  if (!isLogged()) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          prevRoute: "/portfolios/edit",
          authNotice: "Entre na sua conta para editar o seu portfólio.",
        }}
      />
    );
  }

  let userId = null;
  try {
    userId = JSON.parse(localStorage.getItem("user") || "null")?.id ?? null;
  } catch {
    userId = null;
  }

  if (userId) {
    return <Navigate to={`/portfolios/edit/${userId}`} replace />;
  }

  return <Navigate to="/profile" replace />;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, hash]);
  return null;
}

function AppShell() {
  const location = useLocation();
  const isAdminArea = location.pathname === "/admin" || location.pathname.startsWith("/admin/");

  const routes = (
    <Routes>
      {/* ROTAS PÚBLICAS */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/about-us" element={<AboutUs />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/terms-of-use" element={<PrivacyTerms mode="terms" />} />
      <Route path="/privacy" element={<PrivacyTerms mode="privacy" />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/artists" element={<Navigate to="/?type=artista#catalogo" replace />} />
      <Route path="/advertise" element={<Navigate to="/venues/register" replace />} />
      {/* Redireciona /portfolios/edit (sem id) antes da rota dinâmica /portfolios/:id */}
      <Route path="/portfolios/edit" element={<EditPortfolioRedirect />} />
      {/* Portfólios e currículos abertos a visitantes e contratantes */}
      <Route path="/portfolios/:id" element={<Portfolio />} />

      {/* ROTAS LOGADAS */}
      <Route element={<LoggedRoute />}>
        <Route path="/venues" element={<Establishments />} />
        <Route path="/venues/register" element={<EstablishmentRegister />} />
        <Route path="/venues/:id" element={<EstablishmentDetails />} />
        <Route path="/venues/edit/:id" element={<EstablishmentEdit />} />
        <Route path="/venues/:id/events/new" element={<EventRegister />} />
        <Route path="/venues/:establishmentId/events/:eventId" element={<EventDetails />} />
        <Route path="/venues/:establishmentId/events/edit/:eventId" element={<EventEdit />} />

        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/edit" element={<EditProfile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/users/:id/profile" element={<UserProfile />} />

        <Route path="/portfolios/edit/:id" element={<EditPortfolio />} />
      </Route>

      {/* ROTAS ADMINISTRATIVAS */}
      <Route element={<AdminRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="establishments" element={<AdminEstablishments />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="catalogs" element={<AdminCatalogs />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
      </Route>

      {/* ROTAS VISITANTES */}
      <Route element={<GuestRoute />}>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>

      {/* 404 — qualquer rota inexistente */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );

  if (isAdminArea) {
    return routes;
  }

  return (
    <>
      <Header />
      <main>{routes}</main>
      <Footer />
    </>
  );
}

function App() {
  return (
    <SiteSettingsProvider>
      <Router>
        <ScrollToTop />
        <AppShell />
      </Router>
    </SiteSettingsProvider>
  );
}

export default App;

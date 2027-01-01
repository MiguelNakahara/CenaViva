import React, { useState, useRef, useEffect } from "react";
import "./Header.css";
import { FaUserCircle } from 'react-icons/fa';
import { FaBars, FaXmark, FaGear, FaRightFromBracket, FaChevronDown, FaShieldHalved, FaPlus } from 'react-icons/fa6';
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useModal } from "../../feedback/context/ModalContext";
import { useToast } from "../../feedback/context/ToastContext";
import SiteLogo from "../SiteLogo/SiteLogo";
import api from "../../services/api";

function readStoredUser() {
  try {
    return localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;
  } catch {
    return null;
  }
}

function resolveProfileImageUrl(rawPath) {
  const path = String(rawPath ?? '').trim();
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;

  let origin = '';
  try {
    origin = new URL(api.defaults.baseURL).origin;
  } catch {
    origin = '';
  }

  const cleanPath = path.replace(/^\/+/, '');
  const storagePath = cleanPath.startsWith('storage/') ? cleanPath : `storage/${cleanPath}`;
  return origin ? `${origin}/${storagePath}` : `/${storagePath}`;
}

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [storedUser, setStoredUser] = useState(() => readStoredUser());

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const modal = useModal();
  const toast = useToast();

  // Fecha o dropdown de perfil ao clicar fora dele
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsProfileDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Trava o scroll do body enquanto o menu mobile está aberto, e permite
  // fechar com a tecla Esc — comportamento esperado de qualquer off-canvas.
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    function handleEscKey(event) {
      if (event.key === 'Escape') setIsMobileMenuOpen(false);
    }
    document.addEventListener('keydown', handleEscKey);

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleEscKey);
    };
  }, [isMobileMenuOpen]);

  // Fecha o menu mobile automaticamente ao navegar para outra rota,
  // evitando que o painel fique aberto sobre a próxima tela.
  const navigateTo = (route) => {
    setIsMobileMenuOpen(false);
    navigate(route);
  };
  
  const user_type = storedUser?.user_type ?? null;
  const profileImageUrl = resolveProfileImageUrl(storedUser?.profile_image);
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const [isAdmin, setIsAdmin] = useState(() => Boolean(storedUser?.is_admin));

  useEffect(() => {
    setProfileImageFailed(false);
  }, [profileImageUrl]);

  // Mantém o header sincronizado após login, logout ou navegação entre rotas
  useEffect(() => {
    const syncLocalAuth = () => {
      const nextToken = localStorage.getItem('token');
      const nextUser = readStoredUser();
      setToken(nextToken);
      setStoredUser(nextUser);
      setIsAdmin(Boolean(nextToken && nextUser?.is_admin));
    };

    syncLocalAuth();
    window.addEventListener('storage', syncLocalAuth);
    window.addEventListener('auth-changed', syncLocalAuth);
    return () => {
      window.removeEventListener('storage', syncLocalAuth);
      window.removeEventListener('auth-changed', syncLocalAuth);
    };
  }, [location.pathname]);

  // Sincroniza o flag is_admin com o backend caso a sessão no localStorage seja antiga
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();

    async function syncSession() {
      try {
        const { data } = await api.get('/me', { signal: controller.signal });
        const sessionUser = data?.user;
        if (!sessionUser) return;
        localStorage.setItem('user', JSON.stringify(sessionUser));
        if (!controller.signal.aborted) {
          setStoredUser(sessionUser);
          setIsAdmin(Boolean(sessionUser.is_admin));
        }
      } catch {
        // Silencioso: se o token expirar, o interceptor cuida do redirecionamento
      }
    }

    syncSession();
    return () => controller.abort();
  }, [token]);

  const handleLogout = async () => {

    const logout = await modal.confirm({
      type: 'warning',
      title: 'Sair da conta',
      message: 'Deseja mesmo sair da sua conta?',
      confirmLabel: 'Sim, sair',
      cancelLabel: 'Não'
    })

    if (logout) {
      try {
        await api.post('/logout');
      } catch {
        // Mesmo se o token já tiver expirado, limpa a sessão local
      }
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      setToken(null);
      setStoredUser(null);
      setIsAdmin(false);
      setIsProfileDropdownOpen(false);
      setIsMobileMenuOpen(false);
      window.dispatchEvent(new Event('auth-changed'));
      toast.success({
        title: 'DESLOGADO COM SUCESSO',
      });

      navigate('/')
    }

    return

  };

  return (
    <header className="main-header">
      <div className="header-container">
        <div className="logo">
          <Link to="/">
            <SiteLogo imgClassName="site-logo-img" />
          </Link>
        </div>

        {/* --- NAVEGAÇÃO DESKTOP --- */}
        {token ? (
          <nav className="header-nav logged-in">
            <Link to="/" className="nav-link">Página Inicial</Link>
            <Link to="/about-us" className="nav-link">Sobre Nós</Link>
            <Link to="/contact" className="nav-link">Contato</Link>
            {user_type === 'venue' && (
              <>
                <Link to="/venues" className="btn btn-outline-orange-header">Locais</Link>
                <Link to="/venues/register" className="btn btn-primary">Cadastrar meu Local</Link>
              </>
            )}
            {user_type === 'artist' && (
              <Link to={`/portfolios/${storedUser?.id ?? ''}`} className="btn btn-outline-orange-header">Portfólio</Link>
            )}
            {user_type === 'admin' && (
              <>
                <Link to="/venues" className="btn btn-outline-orange-header">Locais</Link>
                <Link to="/venues/register" className="btn btn-primary">Cadastrar meu Local</Link>
                <Link to={`/portfolios/${storedUser?.id ?? ''}`} className="btn btn-outline-orange-header">Portfólio</Link>
              </>
            )}

            <div className="profile-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="profile-trigger"
                onClick={() => setIsProfileDropdownOpen((prev) => !prev)}
                aria-expanded={isProfileDropdownOpen}
                aria-label="Menu da conta"
              >
                {profileImageUrl && !profileImageFailed ? (
                  <img
                    src={profileImageUrl}
                    className="profile-icon profile-avatar-img"
                    alt={`Foto de perfil de ${storedUser?.name || 'usuário'}`}
                    onError={() => setProfileImageFailed(true)}
                  />
                ) : (
                  <FaUserCircle className="profile-icon" aria-hidden="true" />
                )}
                <FaChevronDown className={`profile-chevron ${isProfileDropdownOpen ? 'open' : ''}`} />
              </button>

              <div className={`profile-dropdown-menu ${isProfileDropdownOpen ? 'visible' : ''}`}>
                {isAdmin && (
                  <Link to="/admin" className="profile-dropdown-item" onClick={() => setIsProfileDropdownOpen(false)}>
                    <FaShieldHalved /> Painel Admin
                  </Link>
                )}
                <Link to="/profile" className="profile-dropdown-item" onClick={() => setIsProfileDropdownOpen(false)}>
                  <FaUserCircle /> Meu perfil
                </Link>
                <Link to="/venues/register" className="profile-dropdown-item" onClick={() => setIsProfileDropdownOpen(false)}>
                  <FaPlus /> Cadastrar estabelecimento
                </Link>
                <Link to="/settings" className="profile-dropdown-item" onClick={() => setIsProfileDropdownOpen(false)}>
                  <FaGear /> Configurações
                </Link>
                <div className="profile-dropdown-divisor"></div>
                <button type="button" className="profile-dropdown-item logout" onClick={handleLogout}>
                  <FaRightFromBracket /> Sair
                </button>
              </div>
            </div>
          </nav>
        ) : (
          <nav className="header-nav">
            <Link to="/" className="nav-link">Início</Link>
            <Link to="/artists" className="nav-link">Artistas</Link>
            <Link to="/?type=estabelecimento#catalogo" className="nav-link">Locais</Link>
            <Link to="/about-us" className="nav-link">Sobre</Link>
            <Link to="/contact" className="nav-link">Contato</Link>
            <button type="button" className="btn btn-outline" onClick={() => navigate('/login')}>Entrar</button>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/register')}>Cadastre-se</button>
          </nav>
        )}

        {/* --- GATILHO DO MENU MOBILE --- */}
        <button
          type="button"
          className="mobile-menu-trigger"
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Abrir menu"
        >
          <FaBars />
        </button>
      </div>

      {/* --- OVERLAY + PAINEL OFF-CANVAS (MOBILE) --- */}
      <div
        className={`mobile-menu-overlay ${isMobileMenuOpen ? 'visible' : ''}`}
        onClick={() => setIsMobileMenuOpen(false)}
      ></div>

      <aside className={`mobile-menu-panel ${isMobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-menu-header">
          <span className="logo">
            <SiteLogo imgClassName="site-logo-img" />
          </span>
          <button
            type="button"
            className="mobile-menu-close"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Fechar menu"
          >
            <FaXmark />
          </button>
        </div>

        {token ? (
          <div className="mobile-menu-content">
            <div className="mobile-menu-profile">
              {profileImageUrl && !profileImageFailed ? (
                <img
                  src={profileImageUrl}
                  className="mobile-menu-profile-icon mobile-menu-profile-avatar"
                  alt={`Foto de perfil de ${storedUser?.name || 'usuário'}`}
                  onError={() => setProfileImageFailed(true)}
                />
              ) : (
                <FaUserCircle className="mobile-menu-profile-icon" aria-hidden="true" />
              )}
              <span>{storedUser?.name || 'Minha conta'}</span>
            </div>

            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/')}>Início</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/artists')}>Artistas</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/?type=estabelecimento#catalogo')}>Locais</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/about-us')}>Sobre Nós</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/contact')}>Contato</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/venues')}>Locais</button>
            {isAdmin && (
              <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/admin')}>Painel Admin</button>
            )}
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/profile')}>Meu perfil</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/settings')}>Configurações</button>

            <button type="button" className="btn btn-primary mobile-menu-cta" onClick={() => navigateTo('/venues/register')}>
              Cadastrar meu Local
            </button>

            <button type="button" className="mobile-menu-logout" onClick={handleLogout}>
              <FaRightFromBracket /> Sair
            </button>
          </div>
        ) : (
          <div className="mobile-menu-content">
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/')}>Início</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/artists')}>Artistas</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/?type=estabelecimento#catalogo')}>Locais</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/about-us')}>Sobre Nós</button>
            <button type="button" className="mobile-menu-link" onClick={() => navigateTo('/contact')}>Contato</button>

            <button type="button" className="btn btn-outline mobile-menu-cta" onClick={() => navigateTo('/login')}>
              Entrar
            </button>
            <button type="button" className="btn btn-primary mobile-menu-cta" onClick={() => navigateTo('/venues')}>
              Explorar Locais
            </button>
          </div>
        )}
      </aside>
    </header>
  );
}
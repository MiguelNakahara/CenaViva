import { Link } from 'react-router-dom';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import './Footer.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { settings, resolveImage } = useSiteSettings();
  const logoUrl = resolveImage(settings.site_logo);

  return (
    <footer className="main-footer">
      <div className="footer-container">
        {/* Coluna 1: Info */}
        <div className="footer-col info-col">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo do site" className="footer-logo-img" />
          ) : (
            <h3 className="footer-logo">LOGOTIPO</h3>
          )}
          <p>Conectando talentos, fomentando a cultura e impulsionando negócios locais.</p>
        </div>

        {/* Coluna 2: Navegação */}
        <div className="footer-col">
          <h4>NAVEGAÇÃO</h4>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/about-us">Sobre Nós</Link></li>
            <li><Link to="/register">Anunciar</Link></li>
          </ul>
        </div>

        {/* Coluna 3: Suporte */}
        <div className="footer-col">
          <h4>SUPORTE</h4>
          <ul>
            <li><Link to="/contact">Fale Conosco</Link></li>
            <li><Link to="/terms-of-use">Termos de Uso</Link></li>
            <li><Link to="/privacy">Política de Privacidade</Link></li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <p>&copy; {currentYear} CenaViva - Todos os direitos reservados.</p>
      </div>
    </footer>
  );
}
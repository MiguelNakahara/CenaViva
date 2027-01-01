import { Link } from 'react-router-dom';
import SiteLogo from '../SiteLogo/SiteLogo';
import './Footer.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="main-footer">
      <div className="footer-container">
        {/* Coluna 1: Info */}
        <div className="footer-col info-col">
          <SiteLogo
            imgClassName="footer-logo-img"
            fallbackTag="h3"
            fallbackClassName="footer-logo"
          />
          <p>Conectando talentos, fomentando a cultura e impulsionando negócios locais.</p>
        </div>

        {/* Coluna 2: Navegação */}
        <div className="footer-col">
          <h4>NAVEGAÇÃO</h4>
          <ul>
            <li><Link to="/">Início</Link></li>
            <li><Link to="/about-us">Sobre Nós</Link></li>
            <li><Link to="/venues/register">Anunciar</Link></li>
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
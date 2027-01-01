import { useEffect } from "react";
import { Link } from "react-router-dom";
import "./NotFound.css";

export default function NotFound() {
  useEffect(() => {
    document.title = "Página não encontrada — CenaViva";
  }, []);

  return (
    <section className="nf-page" aria-labelledby="nf-title">
      <div className="nf-card">
        <span className="nf-code" aria-hidden="true">404</span>
        <h1 id="nf-title">Página não encontrada</h1>
        <p>
          O endereço que você tentou acessar não existe ou foi movido.
          Que tal voltar para a página inicial e explorar a cena cultural?
        </p>
        <div className="nf-actions">
          <Link to="/" className="btn btn-primary">
            Voltar para o início
          </Link>
          <Link to="/?type=artista#catalogo" className="btn btn-outline-orange">
            Ver artistas
          </Link>
        </div>
      </div>
    </section>
  );
}

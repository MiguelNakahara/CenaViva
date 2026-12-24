# CenaViva

Plataforma web para conectar artistas, estabelecimentos culturais e eventos de Agudos e região — com portfólios públicos, galeria de imagens, currículos e localização no mapa.

> **Status:** primeira versão concluída — portfólios, estabelecimentos, eventos, avaliações, mapa e área administrativa.
>
> **Demo ao vivo:** [cena-viva-cultura.vercel.app](https://cena-viva-cultura.vercel.app) — a primeira visita pode demorar ~1 minuto enquanto a API gratuita acorda.

![Página inicial do CenaViva](docs/screenshots/home.jpg)

![Portfólio do artista](docs/screenshots/portfolio.jpg)

![Painel administrativo](docs/screenshots/admin.jpg)

## O problema

Artistas e espaços culturais locais costumam divulgar seu trabalho de forma espalhada: redes sociais, PDFs soltos e indicações boca a boca. Quem procura um artista para um evento — ou um espaço para se apresentar — não tem um lugar único e confiável para encontrar essas informações.

## A solução

O CenaViva centraliza essa cena cultural em um só sistema:

- **Portfólio do artista** — galeria de imagens, currículo, clippings (links de trabalhos e matérias), redes sociais e categorias artísticas
- **Estabelecimentos** — cadastro e edição de espaços culturais, com categoria, endereço, infraestrutura e status
- **Eventos** — divulgação de eventos ligados a artistas e estabelecimentos
- **Mapa** — localização de artistas e espaços com Leaflet
- **Avaliações** — reviews para ajudar na escolha de artistas e espaços
- **Área administrativa** — configurações do site e administração de usuários, estabelecimentos e eventos
- **Contas e acesso** — cadastro, login (incluindo Google) e diferentes tipos de usuário
- **Validações brasileiras** — CPF/CNPJ e telefone com máscara e validação

## Stack

| Camada | Tecnologias |
| --- | --- |
| Backend | PHP 8.3, Laravel 13, Laravel Sanctum (API REST) |
| Frontend | React 19, Vite, React Router, Axios |
| Mapas | Leaflet / React Leaflet |
| Banco de dados | SQLite em desenvolvimento (via migrations do Laravel) |

## Arquitetura

```
src/
├── backend/    # API Laravel (models, controllers, migrations, seeders)
└── frontend/   # SPA React que consome a API
```

O backend expõe uma API REST autenticada com Sanctum; o frontend é uma SPA em React que consome essa API. Os principais domínios do sistema são artistas, estabelecimentos, eventos, categorias, documentos, imagens e avaliações.

## Como rodar localmente

### Backend

```bash
cd src/backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

### Frontend

```bash
cd src/frontend
npm install
cp .env.example .env
npm run dev
```

> Configure as variáveis de ambiente a partir dos arquivos `.env.example`. Nunca commite um `.env` real ou credenciais.

## O que este projeto demonstra

- Desenvolvimento fullstack de um sistema real, do banco de dados à interface
- Modelagem de domínio com múltiplas entidades relacionadas (artistas, espaços, eventos, avaliações)
- Autenticação com Laravel Sanctum e login social com Google
- Upload e exibição de imagens e documentos (galeria, currículo, clippings)
- Integração com mapas e validações específicas do contexto brasileiro

## Autor

**Miguel Nakahara** — desenvolvedor fullstack (Laravel + React), construindo sistemas web sob medida para pequenas empresas e projetos locais.

- GitHub: [github.com/MiguelNakahara](https://github.com/MiguelNakahara)
- LinkedIn: [linkedin.com/in/miguel-nakahara-b51a523a0](https://www.linkedin.com/in/miguel-nakahara-b51a523a0/)

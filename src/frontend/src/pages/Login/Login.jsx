import React, { useState } from 'react';
import './Login.css';
import { useToast } from '../../feedback/context/ToastContext';
import { useModal } from '../../feedback/context/ModalContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import api from '../../services/api';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';

// Ícone oficial do Google (multicolor), inline para não depender de pacote externo.
function GoogleIcon() {
  return (
    <svg className="google-icon" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12
        c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24
        c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/>
      <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039
        l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/>
      <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36
        c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/>
      <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571
        c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24
        C44,22.659,43.862,21.35,43.611,20.083z"/>
    </svg>
  );
}

export default function Login() {
  const [credentials, setCredentials] = useState({
    email: '',
    password: ''
  });

  const navigate = useNavigate();
  const location = useLocation();
  const prevRoute = location.state?.prevRoute;
  const authNotice = location.state?.authNotice;
  const redirectTarget =
    typeof prevRoute === 'string' && prevRoute.startsWith('/') && !prevRoute.startsWith('//')
      ? prevRoute
      : '/';

  const toast = useToast();
  const modal = useModal();
  const { settings, resolveImage } = useSiteSettings();
  const logoUrl = resolveImage(settings.site_logo);

  // Controla o estado de carregamento do botão de login, dando feedback visual
  // imediato ao usuário em vez do botão parecer "travado" durante a requisição.
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setCredentials({ ...credentials, [name]: value });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try{
      const response = await api.post('/login', credentials)
      modal.show({
        type: 'success',
        title: 'LOGADO COM SUCESSO',
        message: response.data.message,
        confirmLabel: 'Prosseguir'
      });
        localStorage.setItem('user', JSON.stringify(response.data.user));
        localStorage.setItem('token', response.data.token);
        window.dispatchEvent(new Event('auth-changed'));
        navigate(redirectTarget, { replace: true });
      
    }catch(error){
      modal.show({
          type: 'error',
          title: 'Erro ao fazer login',
          message: error.response.data.message
        });
    }finally{
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      const googleAccessToken = tokenResponse.access_token;
      try {
        const response = await api.post('/auth/google', {
          token: googleAccessToken
        });
        modal.show({
          type: 'success',
          title: 'LOGADO COM SUCESSO',
          message: response.data.message,
          confirmLabel: 'Prosseguir'
        });

        if(response.data.authComplete) {
          localStorage.setItem('user', JSON.stringify(response.data.user));
          localStorage.setItem('token', response.data.token);
          window.dispatchEvent(new Event('auth-changed'));
          navigate(redirectTarget, { replace: true });
        }else {
          navigate('/register', { state: { email: response.data.user.email, name: response.data.user.name, google_id: response.data.user.google_id, expired_at: response.data.user.expired_at } });
        }
      } catch (error) {
        modal.show({
          type: 'error',
          title: 'Erro ao fazer login com Google',
          message: error.response.data.message
        });
      }
    },
    onError: (errorResponse) => {
      modal.show({
        type: 'error',
        title: 'Erro ao fazer login com Google',
        message: errorResponse.error
      });
    }
  });

  return (
    <div className="auth-container">
      <div className="auth-card login-card">
        
        {/* Cabeçalho */}
        <div className="auth-header">
          <button type="button" className="btn-back" onClick={() => window.history.back()}>
            <span className="icon-arrow"></span> Voltar
          </button>
          {logoUrl ? (
            <img src={logoUrl} alt="Logo do site" className="login-logo-img" />
          ) : (
            <span className="logo-text">CenaViva</span>
          )}
        </div>

        {/* Títulos */}
        <div className="auth-content fade-in-up">
          <h1>Bem-vindo de volta</h1>
          <p>Acesse sua conta para gerenciar seus serviços ou explorar a cultura local.</p>
        </div>

        {authNotice && (
          <div className="auth-notice fade-in-up" role="status">
            {authNotice}
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleLogin} className="auth-form">
          <div className="input-group fade-in-up delay-1">
            <label htmlFor="email">Email</label>
            <input 
              type="email" 
              id="email"
              name="email"
              value={credentials.email}
              onChange={handleChange}
              placeholder="seu@email.com" 
              required 
            />
          </div>

          <div className="input-group fade-in-up delay-2">
            <label htmlFor="password">Senha</label>
            <input 
              type="password" 
              id="password"
              name="password"
              value={credentials.password}
              onChange={handleChange}
              placeholder="Digite sua senha" 
              required 
            />
          </div>

          <button type="submit" className={`btn-login fade-in-up delay-3 ${isLoading ? 'is-loading' : ''}`} disabled={isLoading}>
            <span className="btn-login-text">Fazer Login</span>
          </button>
        </form>

        {/* Divisor "ou" */}
        <div className="auth-divider fade-in-up delay-3">
          <span>ou</span>
        </div>

        {/* Login social */}
        <button type="button" className="btn-google fade-in-up delay-4" onClick={handleGoogleLogin}>
          <GoogleIcon />
          Continuar com Google
        </button>

        {/* Rodapé do Card */}
        <div className="auth-footer fade-in-up delay-4">
          <p>Não tem uma conta? <a href="/register" className="highlight-link">Criar sua conta</a></p>
          <a href="/forgot-password" className="highlight-link small-link">Esqueceu senha?</a>
        </div>
      </div>
    </div>
  );
}
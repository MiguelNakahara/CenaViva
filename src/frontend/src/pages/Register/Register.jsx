import React, { useState, useEffect, useRef, use } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  FaMapLocationDot, FaMicrophoneLines, FaCalendarCheck, 
  FaArrowLeft, FaUser, FaIdCard, FaCircleCheck, FaStar,
  FaLocationDot, FaBriefcase, FaCloudArrowUp, FaFolderOpen,
  FaGlobe, FaInstagram, FaFacebook, FaTiktok, FaYoutube, FaLink, FaTwitch, FaLinkedin, FaMapPin,
  FaWhatsapp,
} from 'react-icons/fa6';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import './Register.css';
import { cpf, cnpj } from 'cpf-cnpj-validator';

// Caminhos originais dos assets de imagem
import imgExplore from '/assets/images/mulher.png'; 
import imgArtist from '/assets/images/artistas.png'; 
import imgVenue from '/assets/images/estabelecimento.png'; 
import api from '../../services/api';

import { formatDocument } from '../../components/utils/documents';
import { useModal } from '../../feedback/context/ModalContext';
import { useToast } from '../../feedback/context/ToastContext';
import SiteLogo from '../../components/SiteLogo/SiteLogo';
import DatePicker from '../../components/DatePicker/DatePicker';

import { isValidPhoneNumber } from 'react-phone-number-input';
import PhoneInput from '../../components/PhoneInput/PhoneInput';

// Ajuste para carregar os marcadores padrões do Leaflet no Ecossistema React
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';
L.Marker.prototype.options.icon = L.icon({
  iconUrl, shadowUrl, iconSize: [25, 41], iconAnchor: [12, 41]
});

const INITIAL_FORM_STATE = {
  google_id: '',
  expired_at: '',
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  date_of_birth: '',
  cpf: '',
  // Localização & Geolocalização
  postal_code: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  abbreviation_state: '',
  lat: -22.303,
  lng: -49.065,
  // Perfil Artista
  artistic_name: '',
  comercial_phone: '',
  whatsapp: '',
  website: '',
  socialMedia: [],
  categories: [],
  description: '',
  youtubeLinks: [],
  spotify: '',
  portfolioPhotos: null,
  resumePdf: null,
  clipping: null,
  has_cnpj: false,
  has_mei: false,
  issues_invoice: false,
  available_hire: true,
  fee: '',
  // Perfil Estabelecimento (Venue)
  venueName: '',
  cnpj: '',
  capacity: '',
  venue_description: '',
  infrastructures: [],
  venuePhotos: null,
  accepted_terms: false
};

/**
 * Gatilho de redimensionamento otimizado.
 * O Leaflet precisa saber quando o container muda de tamanho ou visibilidade.
*/

function MapResizeTrigger() {
  const map = useMap();
  
  useEffect(() => {
    if (!map) return;
    
    const handleResize = () => {
      map.invalidateSize();
    };
    
    // Observer para mudanças de tamanho no container
    const observer = new ResizeObserver(handleResize);
    observer.observe(map.getContainer());
    
    // Múltiplos disparos para cobrir animações de transição de etapa
    const timeouts = [50, 150, 300, 600, 1000].map(delay => 
      setTimeout(handleResize, delay)
    );
    
    // Dispara também no evento global de resize (o que acontece quando abre o inspetor)
    window.addEventListener('resize', handleResize);

    return () => {
      observer.disconnect();
      timeouts.forEach(clearTimeout);
      window.removeEventListener('resize', handleResize);
    };
  }, [map]);

  return null;
}

// Capturador de cliques e arrastes para posicionar o marcador no mapa
function LocationMarker({ position, setPosition }) {
  const markerRef = useRef(null);
  const map = useMap();
  const { lat, lng } = position;
  
  useEffect(() => {
    if (lat && lng) {
      map.setView([lat, lng], map.getZoom());
    }
  }, [lat, lng, map]);
  
  useMapEvents({
    click(e) {
      setPosition({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  
  const eventHandlers = {
    dragend() {
      const marker = markerRef.current;
      if (marker != null) {
        setPosition({ lat: marker.getLatLng().lat, lng: marker.getLatLng().lng });
      }
    },
  };

  return lat !== 0 ? (
    <Marker 
    draggable={true} 
    eventHandlers={eventHandlers} 
    position={position} 
      ref={markerRef}
      />
    ) : null;
  }
  
export default function Register() {
    const navigate = useNavigate();
    const modal = useModal();
    const toast = useToast();
    const location = useLocation();
    
    const googleName = location.state?.name;
    const googleEmail = location.state?.email;
    const googleId = location.state?.google_id;
    const expiredAt = location.state?.expired_at;

    const [isLoading, setIsLoading] = useState(false);
    const [isFetchingCep, setIsFetchingCep] = useState(false);
    const cepAbortRef = useRef(null);

  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [step, setStep] = useState(1);

  useEffect(() => {
    document.title = 'Cadastro — CenaViva';
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);
    const [userType, setUserType] = useState('');
    const [formData, setFormData] = useState({
      ...INITIAL_FORM_STATE,
      name: googleName || '',
      email: googleEmail || '',
      google_id: googleId || '',
      expired_at: expiredAt || ''
    });
    const [categories, setCategories] = useState([]);
    const [infrastructure, setInfrastructure] = useState([]);
    const [mediasList, setMediasList] = useState([]);


    useEffect(() => {
      const controller = new AbortController();
      const loadMedias = async () => {
        try {
          const response = await api.get('/social-medias', { signal: controller.signal });
          if (controller.signal.aborted) return;
          const items = Array.isArray(response.data) ? response.data : [];
          setMediasList(items);

          const initialMedias = {};
          items.forEach(item => {
            initialMedias[item.name] = '';
          });

          setFormData(prev => ({
            ...prev,
            socialMedia: {
              ...prev.socialMedia,
              ...initialMedias
            }
          }));
        } catch (error) {
          if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError' || error?.name === 'AbortError') {
            return;
          }
          console.error("Erro ao carregar redes sociais: " + error);
        }
      };

      loadMedias();
      return () => controller.abort();
    }, []);

    const mediasIcons = {
      'instagram': FaInstagram,
      'youtube': FaYoutube,
      'tiktok': FaTiktok,
      'linkedin': FaLinkedin,
      'twitch': FaTwitch,
      'facebook': FaFacebook
    }

  const socialMedia = (name) => {
    const MediaIcon = mediasIcons[name.toLowerCase()] || FaLink;
    const capitalizedName = name.charAt(0) + name.slice(1);
      return (<div className="social-input-wrapper" key={name.toLowerCase()}>
                <MediaIcon className="social-media-icon"/>
                <input type="text" 
                name={`socialMedia.${name}`} 
                value={formData.socialMedia[name]} 
                onChange={handleChange} 
                placeholder={capitalizedName + " | @ ou link"} />
              </div>)
      
    }


  // Mapeamento dinâmico das barras de progresso por perfil escolhido
  const currentSteps = userType === 'customer'
  ? [ { id: 1, label: 'Perfil', icon: FaUser }, { id: 2, label: 'Acesso', icon: FaIdCard }, { id: 3, label: 'Localização', icon: FaMapPin },]
    : userType === 'venue'
    ? [
        { id: 1, label: 'Perfil', icon: FaUser },
        { id: 2, label: 'Acesso', icon: FaIdCard },
        { id: 3, label: 'Localização', icon: FaMapPin },
        { id: 4, label: 'Detalhes', icon: FaCalendarCheck },
        { id: 5, label: 'Estrutura', icon: FaBriefcase }
      ]
    : userType === 'artist'
    ? [
        { id: 1, label: 'Perfil', icon: FaUser },
        { id: 2, label: 'Acesso', icon: FaIdCard },
        { id: 3, label: 'Local', icon: FaLocationDot },
        { id: 4, label: 'Atuação', icon: FaStar },
        { id: 5, label: 'Portfólio', icon: FaBriefcase }
      ]
    : [ { id: 1, label: 'Perfil', icon: FaUser } ];

  const formatPostalCode = (value) => value.replace(/\D/g, '').replace(/^(\d{5})(\d)/, '$1-$2').substring(0, 9);
  const formatCep = formatPostalCode;

  const formatPhone = (value, previousValue = '') => {

    const isErasing = previousValue && value.length < previousValue.length;

    const digits = value.replace(/\D/g ,'');
    const limitedDigits = digits.substring(0,13)

    if(isErasing){
      return value;
    }
    
    if (limitedDigits.length <= 2) {
    return limitedDigits.length > 0 ? `+${limitedDigits}` : '';
  }
  if (limitedDigits.length <= 4) {
    return `+${limitedDigits.substring(0, 2)} (${limitedDigits.substring(2)})`;
  }
  if (limitedDigits.length <= 12) {
    return `+${limitedDigits.substring(0, 2)} (${limitedDigits.substring(2, 4)}) ${limitedDigits.substring(4, 9)}-${limitedDigits.substring(9)}`;
  }
    return `+${limitedDigits.substring(0, 2)} (${limitedDigits.substring(2, 4)}) ${limitedDigits.substring(4, 9)}-${limitedDigits.substring(9)}`;
    
  }
  const fetchWithTimeout = async (url, timeoutMs = 8000, parentSignal = null) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onParentAbort = () => controller.abort();
    if (parentSignal) {
      if (parentSignal.aborted) {
        clearTimeout(timer);
        throw new DOMException('Aborted', 'AbortError');
      }
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timer);
      if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
    }
  };

  const fetchAddressByCep = async (cepValue) => {
    const cleanCep = cepValue.replace(/\D/g, '');
    if (cleanCep.length !== 8) return;

    if (cepAbortRef.current) {
      cepAbortRef.current.abort();
    }
    const requestController = new AbortController();
    cepAbortRef.current = requestController;
    setIsFetchingCep(true);

    try {
      const response = await fetchWithTimeout(
        `https://viacep.com.br/ws/${cleanCep}/json/`,
        8000,
        requestController.signal,
      );
      if (!response.ok) {
        throw new Error(`ViaCEP respondeu com status ${response.status}`);
      }
      const data = await response.json();

      if (requestController.signal.aborted) return;

      if (data.erro) {
        toast.warning({ title: 'CEP Inválido', message: 'Endereço não encontrado.' });
        setError('cep');
        return;
      }

      setError(null);
      const city = data.localidade || '';
      const uf = data.uf || '';
      const street = data.logradouro || '';
      const neighborhood = data.bairro || '';
      const state = data.estado || uf;

      // Preenche o que o ViaCEP retornar (preservando preenchimento manual em CEPs gerais sem rua/bairro)
      setFormData(prev => ({
        ...prev,
        street: street || prev.street,
        neighborhood: neighborhood || prev.neighborhood,
        city: city || prev.city,
        state: state || prev.state,
        abbreviation_state: uf || prev.abbreviation_state,
      }));

      if (!street || !neighborhood) {
        toast.warning({
          title: 'CEP geral encontrado',
          message: 'Este CEP não retornou rua ou bairro automaticamente. Preencha os campos manualmente para continuar.',
        });
      }

      // Geocodificação complementar com timeout curto (não trava o usuário)
      let lat = -23.5505;
      let lng = -46.6333;
      if (city.toLowerCase() === 'agudos' && uf.toUpperCase() === 'SP') {
        lat = -22.4694;
        lng = -48.9863;
      }

      try {
        const query = street ? `${street}, ${city}, ${uf}, Brazil` : `${city}, ${uf}, Brazil`;
        const geoResp = await fetchWithTimeout(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
          5000,
          requestController.signal,
        );
        const geoData = geoResp.ok ? await geoResp.json() : [];

        if (geoData && geoData.length > 0) {
          lat = parseFloat(geoData[0].lat);
          lng = parseFloat(geoData[0].lon);
        } else if (street) {
          const fallbackResp = await fetchWithTimeout(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(`${city}, ${uf}, Brazil`)}`,
            5000,
            requestController.signal,
          );
          const fallbackData = fallbackResp.ok ? await fallbackResp.json() : [];
          if (fallbackData && fallbackData.length > 0) {
            lat = parseFloat(fallbackData[0].lat);
            lng = parseFloat(fallbackData[0].lon);
          }
          if (userType === 'venue') {
            toast.warning({
              title: 'Rua Não Encontrada',
              message: 'A rua não foi encontrada no mapa; ajuste o pino manualmente se necessário.',
            });
          }
        }
      } catch (geoErr) {
        if (!requestController.signal.aborted && userType === 'venue') {
          toast.warning({
            title: 'Mapa aproximado',
            message: 'A busca de coordenadas demorou demais. Ajuste o pino no mapa manualmente se precisar.',
          });
        }
        console.warn('Geocodificação complementar falhou/expirou:', geoErr);
      }

      if (!requestController.signal.aborted) {
        setFormData(prev => ({ ...prev, lat, lng }));
      }
    } catch (err) {
      if (requestController.signal.aborted) return;
      console.error('Erro ao buscar CEP:', err);
      setError('cep');
      toast.warning({
        title: err?.name === 'AbortError' ? 'Tempo esgotado na busca do CEP' : 'Erro ao buscar CEP',
        message: 'A consulta ao CEP demorou ou falhou. Verifique sua conexão ou preencha manualmente.',
      });
    } finally {
      if (cepAbortRef.current === requestController) {
        setIsFetchingCep(false);
      }
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (name.startsWith('socialMedia.')) {
      const network = name.split('.')[1];
      setFormData(prev => ({ ...prev, socialMedia: { ...prev.socialMedia, [network]: value } }));
    } 
    else if (type === 'checkbox') {
      setFormData(prev => ({ ...prev, [name]: checked }));
    } 
    else if (type === 'file') {
      setFormData(prev => ({ ...prev, [name]: files }));
    } 
    else if (name === 'cpf' || name==='cnpj') {
      setFormData(prev => ({ ...prev, [name]: formatDocument(value,name) }));
    } 
    else if (name === 'postal_code') {
      const maskedCep = formatPostalCode(value);
      setFormData(prev => ({ ...prev, [name]: maskedCep }));
      if (maskedCep.length === 9) {fetchAddressByCep(maskedCep);}
    } else if(name==='comercial_phone' || name==='whatsapp'){
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };


  const toggleArrayItem = (field, item) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].includes(item)
        ? prev[field].filter(i => i !== item)
        : [...prev[field], item]
    }));
  };

  const setMapPosition = (pos) => setFormData(prev => ({ ...prev, lat: pos.lat, lng: pos.lng }));

  const handleAddLink = () => {
    setFormData(prev => {
      return {
        ...prev,
        youtubeLinks: [
          ...prev.youtubeLinks,
          ""
        ]
      }
    })
  };

  const handleRemoveLink = (indexToRemove) => {
    setFormData(prev => {
      return {
        ...prev,
        youtubeLinks: prev.youtubeLinks.filter((link, index) => index!==indexToRemove)
      }
    })

  }

  const handleNextStepSubmit = (e) => {
    if(step!==1){
      loadApiData(userType);
    }

    e.preventDefault();
    if(!validateData())
      return;
    setStep((prev) => prev + 1);
  };

  const loadApiData = async (userType) => {

    if(userType === 'artist'){
      const categories = await api.get('/categories/artist');
      const ARTIST_CATEGORIES = categories.data;
      setCategories(ARTIST_CATEGORIES);
    }

    if(userType === 'venue'){
      const categories = await api.get('/categories/venue');
      const VENUE_CATEGORIES = categories.data;
      setCategories(VENUE_CATEGORIES);

      const infrastructure = await api.get('/infrastructures');
      const VENUE_INFRASTRUCTURE = infrastructure.data;
      setInfrastructure(VENUE_INFRASTRUCTURE);
    }
  }
  const apiDataLoading = loadApiData;

  const handleAddressConfirm = async (e) => {
    if(!validateData()){
      return
    }
    const message = userType!='artist' ? 'Verifique se o endereço localizado no mapa está correto!' : 'Verifique as informações do endereço!';
    const confirmLabel = userType!='artist' ? 'Sim, está posicionado corretamente' :'Sim, está correto';
    const response = await modal.confirm({
        type: 'warning',
        title: 'O Endereço Está Correto?',
        message: message,
        confirmLabel: confirmLabel,
        cancelLabel: 'Vou verificar'
      })

      if(response && userType != 'customer'){
        setStep(4);
        return;
      }
      if(response && userType === 'customer')
        return handleSubmit(e);
  }
  const validateData = () => {
    if (step === 2) {
      const nextErrors = {};
      if (!String(formData.name || '').trim()) {
        nextErrors.name = 'Informe seu nome completo.';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(formData.email || '').trim())) {
        nextErrors.email = 'Informe um endereço de e-mail válido.';
      }
      if (userType !== 'customer' && !cpf.isValid(formData.cpf)) {
        nextErrors.cpf = 'CPF inválido. Verifique os números digitados.';
      }
      if (formData.password.length < 8) {
        nextErrors.password = 'A senha deve conter no mínimo 8 caracteres.';
      }
      if (formData.password.trim() !== formData.confirmPassword.trim()) {
        nextErrors.confirmPassword = 'As senhas informadas não coincidem.';
      }
      if (!formData.date_of_birth) {
        nextErrors.date_of_birth = 'Informe sua data de nascimento.';
      } else {
        const birth = new Date(`${formData.date_of_birth}T00:00:00`);
        const minBirthLimit = new Date();
        minBirthLimit.setFullYear(minBirthLimit.getFullYear() - 18);
        minBirthLimit.setHours(0, 0, 0, 0);
        if (Number.isNaN(birth.getTime()) || birth > minBirthLimit) {
          nextErrors.date_of_birth = 'Você deve ter 18 anos ou mais para se cadastrar.';
        }
      }
      if (!formData.accepted_terms) {
        nextErrors.accepted_terms = 'Aceite os Termos de Uso e a Política de Privacidade para continuar.';
      }

      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        const firstMsg = Object.values(nextErrors)[0];
        toast.warning({ title: 'Revise seus dados', message: firstMsg });
        return false;
      }
      setFieldErrors({});
    }
    if(step===3){
      const cleanPostal = String(formData.postal_code || '').replace(/\D/g, '');
      if(cleanPostal.length !== 8){
        toast.warning({
          title: 'CEP Inválido!',
          message: 'Informe um CEP válido com 8 dígitos.'
        });
        return false;
      }

      const missing = [];
      if (!String(formData.street || '').trim()) missing.push('Rua / Logradouro');
      if (userType !== 'customer' && !String(formData.number || '').trim()) missing.push('Número');
      if (!String(formData.neighborhood || '').trim()) missing.push('Bairro');
      if (!String(formData.city || '').trim()) missing.push('Cidade');
      if (!String(formData.state || formData.abbreviation_state || '').trim()) missing.push('Estado / UF');

      if (missing.length > 0) {
        toast.warning({
          title: 'Endereço incompleto',
          message: `Preencha manualmente os seguintes campos para continuar: ${missing.join(', ')}.`,
        });
        return false;
      }
    }
    if(step===4){
        if(!cnpj.isValid(formData.cnpj) && userType === 'venue' || !cnpj.isValid(formData.cnpj) && formData.has_cnpj === true){
          toast.warning({
            title: "Documento Incorreto!",
            message: "Documento Inválido! Verifique e tente novamente"
          });
          return false;
        }if(
          !isValidPhoneNumber(String(formData.comercial_phone || '').replace(/[^\d+]/g, '')) ||
          !isValidPhoneNumber(String(formData.whatsapp || '').replace(/[^\d+]/g, ''))
        ){
          toast.warning({
            title: 'Telefone(s) Inválido(s)',
            message: 'Verifique os numeros de telefone inseridos!'
          })
          return false;
        }
        if(formData.categories.length < 1){
          toast.warning({
            title: 'CATEGORIA INVÁLIDA',
            message: 'Selecione ao menos 1 categoria'
          })
          return false;
        }

      }
  
    return true;
  }
  const DataValidate = validateData;

  const handleArrayChange = (index, value) => {
    setFormData((prev) => {
      const updatedLinks = [...prev.youtubeLinks];
      
      updatedLinks[index] = value;
      return {
        ...prev, youtubeLinks: updatedLinks
      };
    });
  };
  

  const previousStep = () => {
    if (step === 1) window.history.back();
    else if (step === 2) { setUserType(''); setFormData({...INITIAL_FORM_STATE, name: googleName || INITIAL_FORM_STATE.name, email: googleEmail || INITIAL_FORM_STATE.email, google_id: googleId || INITIAL_FORM_STATE.google_id, expired_at: expiredAt || INITIAL_FORM_STATE.expired_at }); setStep(1); }
    else setStep((prev) => prev - 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if(isLoading) return;

    if (!formData.accepted_terms) {
      toast.warning({
        title: 'Consentimento obrigatório',
        message: 'Aceite os Termos de Uso e a Política de Privacidade para finalizar o cadastro.',
      });
      return;
    }

    if (formData.password.trim() !== formData.confirmPassword.trim()) {
      toast.warning({ title: 'Senhas Diferentes', message: 'As senhas informadas não coincidem.' });
      return;
    }

    setIsLoading(true);
    try {

      const cleanPostalCode = formData.postal_code.replace(/\D/g, '');
      const cleanCpf = formData.cpf.replace(/\D/g, '');
      const cleanCnpj = formData.cnpj.replace(/\D/g, '');
      const cleanComercialPhone = formData.comercial_phone.replace(/\D/g , '');
      const cleanWhatsapp = formData.whatsapp.replace(/\D/g , '');

      const dataToSend = new FormData();

      Object.keys(formData).forEach(key => {
        if(key !== 'postal_code' && 
          key !== 'cpf' && 
          key !== 'cnpj' && 
          key !== 'comercial_phone' && 
          key !== 'whatsapp' &&
          key !== 'portfolioPhotos' &&
          key !== 'venuePhotos' &&
          key !== 'resumePdf' &&
          key !== 'clipping' &&
          key !== 'socialMedia' &&
          key !== 'youtubeLinks' &&
          key !== 'categories' &&
          key !== 'infrastructures' &&
          key !== 'accepted_terms')
          {
            dataToSend.append(key,formData[key]);
          }
      });

      if (Array.isArray(formData.categories) && formData.categories.length > 0) {
        formData.categories.forEach((categoryId) => {
          dataToSend.append('categories[]', categoryId);
        });
      }

      if (Array.isArray(formData.infrastructures) && formData.infrastructures.length > 0) {
        formData.infrastructures.forEach((infrastructureId) => {
          dataToSend.append('infrastructures[]', infrastructureId);
        });
      }

      dataToSend.append('accepted_terms', formData.accepted_terms ? '1' : '0');

      dataToSend.append('postal_code', cleanPostalCode);
      if (!String(formData.abbreviation_state || '').trim() && String(formData.state || '').trim()) {
        dataToSend.set('abbreviation_state', String(formData.state).trim().slice(0, 2).toUpperCase());
      }
      dataToSend.append('cpf', cleanCpf);
      dataToSend.append('cnpj', cleanCnpj);
      dataToSend.append('comercial_phone', cleanComercialPhone);
      dataToSend.append('whatsapp', cleanWhatsapp);
      dataToSend.append('user_type', userType);
      
      if(formData.youtubeLinks && formData.youtubeLinks.length > 0){
        formData.youtubeLinks.forEach((link) => {
          if (link.trim !== '')
            dataToSend.append('youtubeLinks[]', link)
        })
      }

      if(formData.socialMedia){
        Object.keys(formData.socialMedia).forEach((key) => {
          const value = formData.socialMedia[key];
          if(value && value.trim() !== ""){
            dataToSend.append(`socialMedia[${key}]`, value);
          }
        })
      }

      if(formData.resumePdf && formData.resumePdf[0]){
        dataToSend.append('resumePdf', formData.resumePdf[0])
      }

      if(formData.portfolioPhotos){
        Array.from(formData.portfolioPhotos).forEach(photo => {
          dataToSend.append('portfolioPhotos[]', photo)
        });
      }

      if(formData.venuePhotos){
        Array.from(formData.venuePhotos).forEach(photo => {
          dataToSend.append('venuePhotos[]', photo)
        });
      }

      if(formData.socialMedia){
        Object.keys(formData.socialMedia).forEach(network => {
          if(formData.socialMedia[network]){
            dataToSend.append(`socialMedia[${network}]`, formData.socialMedia[network]);
          }
        })
      }

      if(formData.clipping){
        Array.from(formData.clipping).forEach((clip) => {
          dataToSend.append('clipping[]', clip);
        })
      }

      const response = await api.post('/register', dataToSend, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      modal.show({ type: 'success', title: 'CONTA CRIADA COM SUCESSO!', message: response.data.message });
      if(response.data.user) {
        localStorage.setItem('user', JSON.stringify(response.data.user));
        localStorage.setItem('token', response.data.token);
      }
      navigate('/');
    } catch (error) {
      const errorObject = error.response.data?.errors;
      const errors = Object.values(errorObject);

      modal.show({ type: 'error', title: 'ERRO NO REGISTRO', message: "Erro ao registrar, verifique suas informações" });
      
      for(const msgError of errors){
        toast.error({
          title: 'Erro ao Cadastrar',
          message: msgError
        })
      }
      
    }finally{
      setIsLoading(false);
    }
  };

  function renderSubmitButtonText(){
    if(isLoading){
      return <span className="spinner"></span>;
    }else if (userType === 'customer' || step===5){
      return 'Finalizar Cadastro'
    }else{
      return 'Próxima Etapa'
    }
  }
  const loading = renderSubmitButtonText;

  return (
    <div className="register-page-wrapper">
      <div className={`register-card step-${step} etapa-${step} user-${userType}`}>
        
        <div className="register-card-header">
          <button type="button" className="btn-back" onClick={previousStep}>
            <FaArrowLeft className="icon-back" /> Voltar
          </button>
          <span className="brand-name">
            <SiteLogo
              imgClassName=""
              imgStyle={{ height: '30px', maxWidth: '150px', width: 'auto', objectFit: 'contain', display: 'block' }}
            />
          </span>
        </div>

        <div className="progress-tracker" style={{ '--total-steps': currentSteps.length, '--total-etapas': currentSteps.length }}>
          {currentSteps.map((item, index) => {
            const Icon = item.icon;
            const isCompleted = step > item.id;
            const isActive = step === item.id;
            return (
              <React.Fragment key={item.id}>
                <div className={`progress-step ${isActive ? 'active' : ''} ${isCompleted ? 'done' : ''}`}>
                  <div className="progress-step-circle">
                    {isCompleted ? <FaCircleCheck className="progress-step-check" /> : <Icon className="progress-step-icon" />}
                  </div>
                  <span className="progress-step-label">{item.label}</span>
                </div>
                {index < currentSteps.length - 1 && (
                  <div className={`progress-connector ${step > item.id ? 'filled' : ''}`}>
                    <div className="progress-connector-fill"></div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* STEP 1: SELEÇÃO DE PERFIL */}
        {step === 1 && (
          <div className="step-container fade-in">
            <div className="register-card-intro">
              <h2>Escolha uma das opções</h2>
              <p>Selecione o perfil que melhor se adapta ao que você procura na plataforma.</p>
            </div>
            <div className="cards-grid">
              <div className="type-card" onClick={() => { setUserType('customer'); setStep(2); }}>
                <div className="card-header-icon"><FaMapLocationDot /></div>
                <div className="card-image-wrapper"><img src={imgExplore} alt="Explorar" /></div>
                <div className="card-content">
                  <h3>Quero encontrar um local / Explorar</h3>
                  <p>Encontre locais e eventos culturais. Descubra shows e feiras artísticas.</p>
                </div>
                <button type="button" className="btn-select-type">Selecionar Explorador</button>
              </div>
              <div className="type-card card-featured" onClick={() => { setUserType('artist'); setStep(2); }}>
                <div className="card-header-icon featured-icon"><FaMicrophoneLines /></div>
                <div className="card-image-wrapper"><img src={imgArtist} alt="Artista" /></div>
                <div className="card-content">
                  <h3>Quero ser um artista da plataforma</h3>
                  <p>Divulgue seu talento e seja encontrado por quem precisa do seu show!</p>
                </div>
                <button type="button" className="btn-select-type">Quero ser Artista</button>
              </div>
              <div className="type-card" onClick={() => { setUserType('venue'); setStep(2); }}>
                <div className="card-header-icon"><FaCalendarCheck /></div>
                <div className="card-image-wrapper"><img src={imgVenue} alt="Estabelecimento" /></div>
                <div className="card-content">
                  <h3>Quero registrar meu estabelecimento</h3>
                  <p>Promova seu espaço e agende eventos para toda a nossa comunidade.</p>
                </div>
                <button type="button" className="btn-select-type">Registrar Local</button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: DADOS BÁSICOS DE ACESSO */}
        {step === 2 && (
          <div className="step-container fade-in">
            <div className="register-card-intro">
              <h2>Crie sua conta de acesso</h2>
              <p>Insira as credenciais básicas essenciais.</p>
            </div>
            <form onSubmit={handleNextStepSubmit} className="register-form" noValidate>
              <div className="input-block">
                <label htmlFor="name">Nome Completo</label>
                <input type="text" id="name" name="name" value={formData.name} onChange={handleChange} placeholder="Digite seu nome completo" required />
                {fieldErrors.name && <small style={{ color: '#dc2626', fontSize: '12px', display: 'block', marginTop: '4px' }}>{fieldErrors.name}</small>}
              </div>

              <div className="input-block">
                <label htmlFor="email">E-mail</label>
                <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} placeholder="seu@email.com" required />
                {fieldErrors.email && <small style={{ color: '#dc2626', fontSize: '12px', display: 'block', marginTop: '4px' }}>{fieldErrors.email}</small>}
              </div>

              <div className="input-row">
                <div className="input-block">
                  <label htmlFor="date_of_birth">Data de Nascimento</label>
                  <DatePicker
                    name="date_of_birth"
                    value={formData.date_of_birth}
                    onChange={handleChange}
                    maxDate={(() => {
                      const d = new Date();
                      d.setFullYear(d.getFullYear() - 18);
                      return d.toISOString().split('T')[0];
                    })()}
                    disabledHint="É necessário ter 18 anos ou mais. Datas mais recentes estão desabilitadas."
                    required
                  />
                  <small style={{ display: 'block', marginTop: '6px', color: '#475569', fontSize: '12px' }}>
                    É necessário ter 18 anos ou mais para se cadastrar na plataforma.
                  </small>
                  {fieldErrors.date_of_birth && <small style={{ color: '#dc2626', fontSize: '12px', display: 'block', marginTop: '2px' }}>{fieldErrors.date_of_birth}</small>}
                </div>
              </div>

              {userType !== 'customer' && (
                <div className="input-block">
                  <label htmlFor="cpf">CPF</label>
                  <input type="text" id="cpf" name="cpf" value={formData.cpf} onChange={handleChange} placeholder="000.000.000-00" maxLength="14" required />
                  {fieldErrors.cpf && <small style={{ color: '#dc2626', fontSize: '12px', display: 'block', marginTop: '4px' }}>{fieldErrors.cpf}</small>}
                </div>
              )}

              <div className="input-block">
                <label htmlFor="password">Senha</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Crie uma senha forte"
                    autoComplete='new-password'
                    style={{ width: '100%', paddingRight: '72px' }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#475569',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                <small style={{ display: 'block', marginTop: '4px', color: formData.password.length >= 8 ? '#15803d' : '#475569', fontSize: '12px' }}>
                  Regras da senha: mínimo de 8 caracteres.
                </small>
                {fieldErrors.password && <small style={{ color: '#dc2626', fontSize: '12px', display: 'block', marginTop: '2px' }}>{fieldErrors.password}</small>}
              </div>

              <div className="input-block">
                <label htmlFor="confirmPassword">Confirmar Senha</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="confirmPassword"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="Repita sua senha"
                    autoComplete='new-password'
                    style={{ width: '100%', paddingRight: '72px' }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#475569',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {showConfirmPassword ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                {fieldErrors.confirmPassword && <small style={{ color: '#dc2626', fontSize: '12px', display: 'block', marginTop: '4px' }}>{fieldErrors.confirmPassword}</small>}
              </div>

              <label className="consent-box" htmlFor="accepted_terms">
                <input
                  type="checkbox"
                  id="accepted_terms"
                  name="accepted_terms"
                  checked={Boolean(formData.accepted_terms)}
                  onChange={handleChange}
                />
                <span>
                  Li e concordo com os{' '}
                  <Link to="/terms-of-use" target="_blank" rel="noopener noreferrer">
                    Termos de Uso
                  </Link>{' '}
                  e estou ciente da{' '}
                  <Link to="/privacy" target="_blank" rel="noopener noreferrer">
                    Política de Privacidade
                  </Link>
                  , autorizando o tratamento dos meus dados pessoais conforme a{' '}
                  <strong>LGPD (Lei nº 13.709/2018)</strong>.
                </span>
              </label>
              {fieldErrors.accepted_terms && <small style={{ color: '#dc2626', fontSize: '12px', display: 'block', marginTop: '-6px' }}>{fieldErrors.accepted_terms}</small>}

              <button type="submit" className="btn-submit-form">
                Próxima Etapa
              </button>
            </form>
          </div>
        )}

        {/* STEP 3: LOCALIZAÇÃO & MAPA */}
        {step === 3 && (
          <div className="step-container fade-in">
            <div className="register-card-intro">
              <h2>{userType === 'venue' ? 'Endereço do Estabelecimento' : 'Onde você está localizado?'}</h2>
              <p>Digite seu CEP para autocompletar seu endereço.</p>
            </div>
            <form className="register-form layout-vertical">
              
              <div className="input-row">
                <div className="input-block"><label>CEP</label><input type="text" name="postal_code" value={formData.postal_code} onChange={handleChange} placeholder="00000-000" maxLength="9" required /></div>
                <div className="input-block"><label>Estado</label><input type="text" name="state" value={formData.state} onChange={handleChange} placeholder={isFetchingCep ? 'Buscando...' : 'UF'} required /></div>
              </div>

              <div className="input-row">
                <div className="input-block flex-2"><label>Rua / Logradouro</label><input type="text" name="street" value={formData.street} onChange={handleChange} placeholder={isFetchingCep ? 'Buscando rua...' : 'Rua / Logradouro'} required /></div>
                {userType != 'customer' ? (<div className="input-block flex-1"><label>Número</label><input type="text" name="number" value={formData.number} onChange={handleChange} placeholder="Ex: 123" required /></div>) : ''}
              </div>

              <div className="input-row">
                <div className="input-block flex-1"><label>Bairro</label><input type="text" name="neighborhood" value={formData.neighborhood} onChange={handleChange} placeholder={isFetchingCep ? 'Buscando...' : 'Bairro'} required /></div>
                {userType != 'customer' ? (<div className="input-block flex-1"><label>Complemento</label><input type="text" name="complement" value={formData.complement} onChange={handleChange} placeholder="Sala, Bloco, Galpão..." /></div>) : '' }
              </div>

              <div className="input-block"><label>Cidade</label><input type="text" name="city" value={formData.city} onChange={handleChange} placeholder={isFetchingCep ? 'Buscando...' : 'Cidade'} required /></div>

              {/* MAPA COM CORREÇÃO DE ALTURA E GATILHO DE RESIZE */}
              { userType === 'venue' && (
                <div className="register-map-wrapper stacked-map">
                  <label className="map-label">Posição no Mapa (Arraste o pino para precisão)</label>
                  <div className="leaflet-map-container">
                    <MapContainer 
                      key={`map-step-3-${userType}`}
                      center={[formData.lat, formData.lng]} 
                      zoom={15} 
                      scrollWheelZoom={false} 
                      style={{ height: '100%', width: '100%' }}
                    >
                      <TileLayer 
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
                      />
                      <LocationMarker position={{ lat: formData.lat, lng: formData.lng }} setPosition={setMapPosition} />
                      <MapResizeTrigger />
                    </MapContainer>
                  </div>
                </div>
                )
              }
              
              <button type="button" className={`btn-submit-form ${isLoading ? 'loading' : ''}`} disable={isLoading.toString()}  onClick={(e) => handleAddressConfirm(e)}> {renderSubmitButtonText()} </button>
            </form>
          </div>
        )}

        {/* STEP 4: INFORMAÇÕES DE ATUAÇÃO (APENAS ARTISTA) */}
        {step === 4 && userType === 'artist' && (
          <div className="step-container fade-in">
            <div className="register-card-intro">
              <h2>Informações de Atuação</h2>
              <p>Fale-nos sobre sua identidade artística e seus canais de contato direto.</p>
            </div>
            <form onSubmit={handleNextStepSubmit} className="register-form">
              <div className="input-block">
                  <label>Nome Artístico</label>
                  <input type="text" name="artistic_name" value={formData.artistic_name} onChange={handleChange} placeholder="Ex: Vin Diesel" required />
                </div>

              <div className="input-row">
                <div className="input-block">
                  <label>Telefone Comercial</label>
                  <PhoneInput name="comercial_phone" value={formData.comercial_phone} onChange={handleChange} required />
                </div>
                <div className="input-block">
                  <label>WhatsApp para Contratos</label>
                  <PhoneInput name="whatsapp" value={formData.whatsapp} onChange={handleChange} required />
                </div>
              </div>
              <p className="field-public-warning">
                Aviso: o telefone comercial e o WhatsApp informados ficarão <strong>visíveis publicamente</strong> no seu portfólio/perfil para facilitar o contato profissional.
              </p>

              <div className="input-block">
                <label><FaGlobe /> Site Oficial ou Linktree (Opcional)</label>
                <input type="url" name="website" value={formData.website} onChange={handleChange} placeholder="https://seusite.com" />
              </div>

              <div className="social-inputs-grid">
                {mediasList.map((media) => socialMedia(media.name))}
              </div>
              <div className="input-block">
                <label>Áreas Culturais de Atuação (Selecione múltiplas)</label>
                <div className="chips-container">
                  {categories.map(cat => (
                    <button key={cat.id} type="button" className={`chip ${formData.categories.includes(cat.id) ? 'selected' : ''}`} onClick={() => toggleArrayItem('categories', cat.id)}>
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="btn-submit-form">Configurar Portfólio</button>
            </form>
          </div>
        )}

        {/* STEP 4: DETALHES DO ESPAÇO (APENAS VENUE) */}
        {step === 4 && userType === 'venue' && (
          <div className="step-container fade-in">
            <div className="register-card-intro">
              <h2>Detalhes do Espaço</h2>
              <p>Como o público e os artistas verão o seu estabelecimento?</p>
            </div>
            <form onSubmit={handleNextStepSubmit} className="register-form">
              <div className="input-row">
                <div className="input-block flex-2">
                  <label>Nome do Estabelecimento / Fantasia</label>
                  <input type="text" name="venueName" value={formData.venueName} onChange={handleChange} placeholder="Ex: Galpão das Artes Lapa" required />
                </div>
                <div className="input-block flex-1">
                  <label>Capacidade (Pessoas)</label>
                  <input type="number" name="capacity" value={formData.capacity} onChange={handleChange} placeholder="Ex: 300" required />
                </div>
              </div>

              <div className="input-block">
                <label>Descrição do Espaço</label>
                <textarea name="venueDescription" value={formData.venueDescription} onChange={handleChange} rows="3" placeholder="Apresente o seu espaço para os artistas e o público..." required style={{ resize: 'none' }}></textarea>
              </div>

              <div className="input-block">
                <label htmlFor="cnpj">CNPJ</label>
                <input type="text" id="cnpj" name="cnpj" value={formData.cnpj} onChange={handleChange} placeholder="000.000.000-00" maxLength="18" required />
              </div>

              <div className="input-row">
                <div className="input-block"><label>Telefone do Local</label><PhoneInput name="comercial_phone" value={formData.comercial_phone} onChange={handleChange} required /></div>
                <div className="input-block"><label>WhatsApp Comercial</label><PhoneInput name="whatsapp" value={formData.whatsapp} onChange={handleChange} required /></div>
              </div>
              <p className="field-public-warning">
                Aviso: o telefone do local e o WhatsApp comercial ficarão <strong>visíveis publicamente</strong> na página do estabelecimento e no seu perfil.
              </p>

              <div className="social-inputs-grid">
                <div className="social-input-wrapper"><FaGlobe className="social-media-icon" /><input type="url" name="website" value={formData.website} onChange={handleChange} placeholder="Site Oficial (https://...)" /></div>
              </div>

              <div className="social-inputs-grid">
                {mediasList.map((media) => socialMedia(media.name))}
              </div>

              <div className="input-block">
                <label>Categoria do Espaço (Selecione múltiplas)</label>
                <div className="chips-container">
                  {categories.map(cat => (
                    <button key={cat.id} type="button" className={`chip ${formData.categories.includes(cat.id) ? 'selected' : ''}`} onClick={() => toggleArrayItem('categories', cat.id)}>
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="btn-submit-form">Avançar para Estrutura</button>
            </form>
          </div>
        )}

        {/* STEP 5: PORTFÓLIO PREMIUM (APENAS ARTISTA) */}
        {step === 5 && userType === 'artist' && (
          <div className="step-container fade-in">
            <div className="register-card-intro">
              <h2>Portfólio & Informações de Negócio</h2>
              <p>Envie sua mídia profissional e marque suas condições de faturamento.</p>
            </div>
            <form onSubmit={handleSubmit} className="register-form">
              <div className="input-block">
                <label>Biografia / Apresentação Curta</label>
                <textarea name="description" value={formData.description} onChange={handleChange} rows="3" placeholder="Fale de sua trajetória e principais shows..." required></textarea>
              </div>

              <div className="input-row">
                <div className="input-block">
                  <label>Links de Vídeos (YouTube)</label>
                  {
                    formData.youtubeLinks.map((value, index) => (
                      <div className="input-link">
                        <input key={index} type="text" name="youtubeLinks" value={value} onChange={(e) => handleArrayChange(index, e.target.value)} placeholder="Cole seu link aqui" />
                        <button type="button" className="btn-app btn-app--secondary" onClick={() => handleRemoveLink(index)}>Excluir</button>
                      </div>
                    ))

                  }
                  {
                    formData.youtubeLinks.length<5 && (
                      <button type="button" className="btn-app btn-app--add" onClick={handleAddLink}>+</button>
                    )
                    
                  }
                </div>
              </div>

              <div className="input-row">
                <div className="input-block">
                  <label>Playlist ou Álbum (Spotify)</label>
                  <input type="text" name="spotify" value={formData.spotify} onChange={handleChange} placeholder="Link do artista ou faixa" />
                </div>
              </div>

              <div className="premium-file-grid">
                <label className="file-dropzone">
                  <input type="file" name="portfolioPhotos" onChange={handleChange} multiple accept="image/*" />
                  <FaCloudArrowUp className="dropzone-icon" />
                  <span className="dropzone-title">Fotos do Portfólio</span>
                  <span className="dropzone-sub">{formData.portfolioPhotos ? `${formData.portfolioPhotos.length} selecionadas` : 'PNG ou JPG, múltiplos'}</span>
                </label>

                <label className="file-dropzone">
                  <input type="file" name="resumePdf" onChange={handleChange} accept="application/pdf" />
                  <FaFolderOpen className="dropzone-icon" />
                  <span className="dropzone-title">Currículo Artístico</span>
                  <span className="dropzone-sub">{formData.resumePdf ? 'Arquivo pronto' : 'Apenas formato PDF (máx. 5 MB)'}</span>
                </label>

                <label className="file-dropzone">
                  <input type="file" name="clipping" onChange={handleChange} multiple accept=".pdf,image/*" />
                  <FaFolderOpen className="dropzone-icon" />
                  <span className="dropzone-title">Clipping e Imprensa</span>
                  <span className="dropzone-sub">{formData.clipping ? `${formData.clipping.length} arquivos` : 'PDF ou imagens (máx. 5 MB)'}</span>
                </label>
              </div>
              <p className="field-public-warning">
                <strong>Atenção sobre o currículo e clippings:</strong> esses arquivos ficam acessíveis no seu portfólio para quem desejar contratá-lo. <strong>Não inclua dados sensíveis</strong> nem documentos pessoais (CPF, RG, endereço residencial ou dados de saúde) no PDF.
              </p>

              <div className="professional-card-panel">
                <h4>Condições Jurídicas e Contratação</h4>
                <div className="modern-switch-grid">
                  <label className="modern-switch-tile"><input type="checkbox" name="has_cnpj" checked={formData.has_cnpj} onChange={handleChange} /><div className="tile-content"><span className="tile-title">Possui CNPJ</span></div></label>
                  <label className="modern-switch-tile"><input type="checkbox" name="has_mei" checked={formData.has_mei} onChange={handleChange} /><div className="tile-content"><span className="tile-title">Possui MEI</span></div></label>
                  {(formData.has_cnpj || formData.has_mei) && (
                    <div className="input-block" style={{ gridColumn: '1 / -1', width: '100%' }}>
                      <input 
                        type="text" 
                        name="cnpj" 
                        placeholder="00.000.000/0000-00" 
                        value={formData.cnpj} 
                        onChange={handleChange} 
                        required
                      />
                    </div>
                  ) }
                  <label className="modern-switch-tile"><input type="checkbox" name="issues_invoice" checked={formData.issues_invoice} onChange={handleChange} /><div className="tile-content"><span className="tile-title">Emite Nota Fiscal</span></div></label>
                  <label className="modern-switch-tile"><input type="checkbox" name="available_hire" checked={formData.available_hire} onChange={handleChange} /><div className="tile-content"><span className="tile-title">Disponível para Contratação</span></div></label>
                </div>
                <div className="input-block fee-block cache-block">
                  <label>Estimativa de Cachê (Opcional)</label>
                  <input type="text" name="fee" value={formData.fee} onChange={handleChange} placeholder="R$ 0,00" />
                </div>
              </div>

              <button type="submit" className={`btn-submit-form ${isLoading ? 'loading' : ''}`} >{renderSubmitButtonText()}</button>
            </form>
          </div>
        )}

        {/* STEP 5: ESTRUTURA DO LOCAL (APENAS VENUE) */}
        {step === 5 && userType === 'venue' && (
          <div className="step-container fade-in">
            <div className="register-card-intro">
              <h2>Estrutura & Fotos do Local</h2>
              <p>O que seu espaço oferece para os artistas e produções?</p>
            </div>
            <form onSubmit={handleSubmit} className="register-form">
              <div className="input-block">
                <label>Infraestrutura Disponível (Marque todas que se aplicam)</label>
                <div className="chips-container">
                  {infrastructure.map(inf => (
                    <button key={inf.id} type="button" className={`chip ${formData.infrastructures.includes(inf.id) ? 'selected' : ''}`} onClick={() => toggleArrayItem('infrastructures', inf.id)}>
                      {inf.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="input-block">
                <label className="file-dropzone full-width">
                  <input type="file" name="venuePhotos" onChange={handleChange} multiple accept="image/*" />
                  <FaCloudArrowUp className="dropzone-icon" />
                  <span className="dropzone-title">Fotos do Estabelecimento</span>
                  <span className="dropzone-sub">{formData.venuePhotos ? `${formData.venuePhotos.length} fotos selecionadas` : 'Arraste ou clique para enviar fotos do seu espaço'}</span>
                </label>
              </div>

              <button type="submit" className={`btn-submit-form ${isLoading ? 'loading' : ''}`} > {renderSubmitButtonText()} </button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}

export { Register as Cadastro };
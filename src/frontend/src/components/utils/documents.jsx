 export const cleanOnlyNumbers = (value) => {
    return value.replace(/\D/g, '');
  };

  export const formatCpf = (value) => { 
    const cpf = cleanOnlyNumbers(value);
    return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  };

 export const formatCnpj = (value) => {
    const cnpj = cleanOnlyNumbers(value);
    return cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  };

  export const formatDocument = (value, name) => {
    const document = cleanOnlyNumbers(value);

    if (document.length > 11 && name==='cnpj') {
      return formatCnpj(document);
    }
    
    if(document.length < 12 && name==='cpf')
      return formatCpf(document);
  };
import React, { useState } from 'react';
import './Popup.css'; // Importa o CSS para o popup

// Componente para o Popup
const Popup = ({ message, onClose }) => {
  return (
    <div className="popup-overlay">
      <div className="popup-content">
        <h2>Sucesso!</h2>
        <p>{message}</p>
        <button onClick={onClose}>Ir para Login</button>
      </div>
    </div>
  );
};


function Cadastro() {
  const [formData, setFormData] = useState({
    nome: '',
    email: '',
    senha: '',
    cpf: '',
    idade: '',
    tipoUsuario: 'Paciente'
  });
  
  const [showPopup, setShowPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prevState => ({ ...prevState, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(''); // Limpa erros anteriores

    try {
      // Faz a requisição para o seu backend
      const response = await fetch('http://localhost:5000/api/cadastro', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Ocorreu um erro.');
      }
      
      // Se tudo deu certo, mostra o popup
      setShowPopup(true);

    } catch (error) {
      setErrorMessage(error.message);
    }
  };
  
  const handleClosePopup = () => {
    setShowPopup(false);
    // Aqui você redirecionaria para a página de login
    // window.location.href = '/login'; 
    console.log("Redirecionando para login...");
  };

  return (
    <div>
      {/* O componente Popup só é renderizado se showPopup for true */}
      {showPopup && <Popup message="Seu cadastro foi finalizado com sucesso." onClose={handleClosePopup} />}

      <form onSubmit={handleSubmit}>
        {/* ... Seus campos de input (nome, email, etc) ... */}
        <input name="nome" value={formData.nome} onChange={handleChange} placeholder="Nome" required />
        <input name="email" type="email" value={formData.email} onChange={handleChange} placeholder="Email" required />
        <input name="senha" type="password" value={formData.senha} onChange={handleChange} placeholder="Senha" required />
        <input name="cpf" value={formData.cpf} onChange={handleChange} placeholder="CPF" required />
        <input name="idade" type="number" value={formData.idade} onChange={handleChange} placeholder="Idade" required />
        <select name="tipoUsuario" value={formData.tipoUsuario} onChange={handleChange}>
            <option value="paciente">Paciente</option>
            <option value="responsavel">Responsável</option>
        </select>
        <button type="submit">Cadastrar</button>
        {errorMessage && <p style={{color: 'red'}}>{errorMessage}</p>}
      </form>
    </div>
  );
}

export default Cadastro;
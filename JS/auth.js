document.addEventListener('DOMContentLoaded', () => {
    const cadastroForm = document.getElementById('cadastroForm');
    const loginForm = document.getElementById('loginForm');
    const tipoUsuarioSelect = document.getElementById('tipoUsuario');
    const campoResponsavel = document.getElementById('campoResponsavel');

    // Controle visual do campo "Responsável"
    if (tipoUsuarioSelect) {
        tipoUsuarioSelect.addEventListener('change', () => {
            if (tipoUsuarioSelect.value === 'paciente') {
                campoResponsavel.style.display = 'block';
            } else {
                campoResponsavel.style.display = 'none';
            }
        });
    }

    // --- PROCESSO DE CADASTRO (Conectado ao SQL Server) ---
    if (cadastroForm) {
        cadastroForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const usuarioData = {
                nome: document.getElementById('nome').value,
                email: document.getElementById('email').value,
                senha: document.getElementById('senha').value,
                cpf: document.getElementById('cpf').value,
                idade: document.getElementById('idade').value,
                tipoUsuario: document.getElementById('tipoUsuario').value,
                emailResponsavel: document.getElementById('emailResponsavel').value
            };

            try {
                const response = await fetch('http://localhost:5000/api/cadastro', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(usuarioData)
                });

                const data = await response.json();

                if (response.ok) {
                    alert('Cadastro realizado com sucesso!');
                    window.location.href = 'index.html'; 
                } else {
                    alert(data.message || 'Erro ao cadastrar.');
                }
            } catch (error) {
                console.error('Erro:', error);
                alert('Erro ao conectar com o servidor.');
            }
        });
    }

    // --- PROCESSO DE LOGIN (Conectado ao SQL Server) ---
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const loginData = {
                email: document.getElementById('email').value,
                senha: document.getElementById('senha').value
            };

            try {
                const response = await fetch('http://localhost:5000/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(loginData)
                });

                const data = await response.json();

                if (response.ok) {
                    data.user.medicamentos = []; 
                    data.user.agenda = [];
                    
                    sessionStorage.setItem('loggedInUser', JSON.stringify(data.user));
                    window.location.href = 'dashboard.html';
                } else {
                    alert(data.message || 'E-mail ou senha incorretos.');
                }
            } catch (error) {
                console.error('Erro:', error);
                alert('Erro ao conectar com o servidor.');
            }
        });
    }
});
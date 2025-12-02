document.addEventListener('DOMContentLoaded', () => {
    // ---- 1. VERIFICAÇÃO DE SEGURANÇA (LOGIN) ----
    const loggedInUser = JSON.parse(sessionStorage.getItem('loggedInUser'));
    if (!loggedInUser) {
        alert('Você precisa estar logado para acessar esta página.');
        window.location.href = 'index.html';
        return;
    }

    // Normaliza os dados do usuário (Garante que funcionará com Maiúscula ou minúscula vindo do banco)
    const myUserId = loggedInUser.Id || loggedInUser.id;
    const myUserName = loggedInUser.Nome || loggedInUser.nome;
    const myUserEmail = loggedInUser.Email || loggedInUser.email;
    const myUserType = loggedInUser.TipoUsuario || loggedInUser.tipoUsuario;

    // Variável de controle: Define de QUEM é a agenda que está sendo vista agora
    // Por padrão, começa sendo a do próprio usuário logado
    let usuarioAgendaAtualId = myUserId; 

    // ---- 2. SELEÇÃO DE ELEMENTOS DO HTML ----
    const welcomeMessage = document.getElementById('welcomeMessage');
    const logoutButton = document.getElementById('logoutButton');
    
    // Área de seleção de Paciente (Só aparece para Responsáveis)
    const areaSelecaoPaciente = document.getElementById('areaSelecaoPaciente');
    const selectPaciente = document.getElementById('selectPaciente');

    // Botões do Menu e Seções
    const btnAgenda = document.getElementById('btnAgenda');
    const btnMedicamentos = document.getElementById('btnMedicamentos');
    const btnPerfil = document.getElementById('btnPerfil');
    const agendaSection = document.getElementById('agendaSection');
    const medicamentosSection = document.getElementById('medicamentosSection');
    const perfilSection = document.getElementById('perfilSection');

    // Formulários e Listas
    const medicamentoForm = document.getElementById('medicamentoForm');
    const listaMedicamentos = document.getElementById('listaMedicamentos');
    const perfilInfo = document.getElementById('perfilInfo');
    const btnLimparAgenda = document.getElementById('btnLimparAgenda');

    // Componentes do Calendário/Modal
    const calendar = document.getElementById('calendar');
    const modal = document.getElementById('eventoModal');
    const closeModal = document.querySelector('.close-button');
    const eventoForm = document.getElementById('eventoForm');
    const eventMedicamentoSelect = document.getElementById('eventMedicamento');

    // ---- 3. INICIALIZAÇÃO DA PÁGINA ----
    welcomeMessage.textContent = `Bem-vindo(a), ${myUserName}!`;

    // Lógica Inteligente: Se for Responsável, busca os dependentes
    if (myUserType === 'responsavel') {
        carregarPacientesVinculados();
    }

    // Carrega as seções iniciais
    showSection('agenda');      // Começa na aba Agenda
    loadPerfil();               // Preenche perfil
    loadMedicamentosDoBanco();  // Preenche lista de remédios
    loadAgendaDoBanco(usuarioAgendaAtualId); // Carrega o calendário

    // ---- 4. LÓGICA DE PACIENTES VINCULADOS (RESPONSÁVEL) ----
    async function carregarPacientesVinculados() {
        try {
            // Mostra a caixinha de seleção
            if(areaSelecaoPaciente) areaSelecaoPaciente.style.display = 'block';

            // Adiciona a opção padrão (O próprio usuário)
            selectPaciente.innerHTML = `<option value="${myUserId}">Minha Própria Agenda</option>`;

            // Busca no servidor quem cadastrou este email como responsável
            const response = await fetch(`http://localhost:5000/api/meus-pacientes/${myUserEmail}`);
            const pacientes = await response.json();

            // Preenche o Select
            pacientes.forEach(paciente => {
                const option = document.createElement('option');
                option.value = paciente.Id;
                option.textContent = `Paciente: ${paciente.Nome}`;
                selectPaciente.appendChild(option);
            });

            // Evento: Quando trocar o nome no select, muda a agenda na hora
            selectPaciente.addEventListener('change', () => {
                usuarioAgendaAtualId = selectPaciente.value; // Atualiza o ID alvo
                loadAgendaDoBanco(usuarioAgendaAtualId);     // Recarrega o calendário com o novo ID
            });

        } catch (error) {
            console.error('Erro ao buscar pacientes vinculados:', error);
        }
    }

    // ---- 5. NAVEGAÇÃO ENTRE ABAS ----
    btnAgenda.addEventListener('click', () => showSection('agenda'));
    btnMedicamentos.addEventListener('click', () => showSection('medicamentos'));
    btnPerfil.addEventListener('click', () => showSection('perfil'));

    function showSection(sectionName) {
        // Esconde tudo
        agendaSection.style.display = 'none';
        medicamentosSection.style.display = 'none';
        perfilSection.style.display = 'none';
        
        // Remove classe 'active' dos botões
        btnAgenda.classList.remove('active');
        btnMedicamentos.classList.remove('active');
        btnPerfil.classList.remove('active');

        // Mostra a seção escolhida
        if (sectionName === 'agenda') {
            agendaSection.style.display = 'block';
            btnAgenda.classList.add('active');
            // Recarrega a agenda para garantir dados frescos
            loadAgendaDoBanco(usuarioAgendaAtualId); 
        } else if (sectionName === 'medicamentos') {
            medicamentosSection.style.display = 'block';
            btnMedicamentos.classList.add('active');
        } else if (sectionName === 'perfil') {
            perfilSection.style.display = 'block';
            btnPerfil.classList.add('active');
        }
    }

    // Botão Sair
    logoutButton.addEventListener('click', () => {
        sessionStorage.removeItem('loggedInUser');
        window.location.href = 'index.html';
    });

    // ---- 6. ABA PERFIL ----
    function loadPerfil() {
        perfilInfo.innerHTML = `
            <p><strong>Nome:</strong> ${myUserName}</p>
            <p><strong>Email:</strong> ${myUserEmail}</p>
            <p><strong>Tipo:</strong> ${myUserType}</p>
            <p><strong>CPF:</strong> ${loggedInUser.CPF || loggedInUser.cpf || 'Não informado'}</p>
        `;
    }

    // ---- 7. ABA MEDICAMENTOS (CRUD COMPLETO) ----
    
    // Adicionar Medicamento
    medicamentoForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nome = document.getElementById('nomeMedicamento').value;
        const dosagem = document.getElementById('dosagem').value;

        try {
            const response = await fetch('http://localhost:5000/api/medicamentos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usuarioId: myUserId, nome, dosagem })
            });

            if (response.ok) {
                alert('Medicamento salvo com sucesso!');
                medicamentoForm.reset();
                loadMedicamentosDoBanco(); // Atualiza a lista
            } else {
                alert('Erro ao salvar medicamento.');
            }
        } catch (error) { console.error(error); }
    });

    // Listar Medicamentos (Com botão de Excluir)
    async function loadMedicamentosDoBanco() {
        try {
            const response = await fetch(`http://localhost:5000/api/medicamentos/${myUserId}`);
            const medicamentos = await response.json();

            listaMedicamentos.innerHTML = '';
            eventMedicamentoSelect.innerHTML = '<option value="">Selecione...</option>';

            if (medicamentos.length === 0) {
                listaMedicamentos.innerHTML = '<li>Nenhum medicamento cadastrado.</li>';
                return;
            }

            medicamentos.forEach(med => {
                // Criação do Item da Lista (LI)
                const li = document.createElement('li');
                li.style.display = 'flex';
                li.style.justifyContent = 'space-between';
                li.style.alignItems = 'center';
                li.style.marginBottom = '5px';
                li.style.padding = '8px';
                li.style.borderBottom = '1px solid #eee';

                // Texto do Medicamento
                const spanTexto = document.createElement('span');
                spanTexto.textContent = `${med.Nome} - ${med.Dosagem}`;

                // Botão de Excluir (Lixeira)
                const btnExcluir = document.createElement('button');
                btnExcluir.textContent = '🗑️';
                btnExcluir.title = 'Excluir medicamento';
                btnExcluir.style.backgroundColor = '#ff4444';
                btnExcluir.style.color = 'white';
                btnExcluir.style.border = 'none';
                btnExcluir.style.borderRadius = '5px';
                btnExcluir.style.padding = '5px 10px';
                btnExcluir.style.cursor = 'pointer';
                btnExcluir.style.marginLeft = '10px';

                // Ação de Excluir
                btnExcluir.onclick = async () => {
                    if (confirm(`Tem certeza que deseja excluir o medicamento "${med.Nome}"?`)) {
                        try {
                            const resp = await fetch(`http://localhost:5000/api/medicamentos/${med.Id}`, { method: 'DELETE' });
                            if (resp.ok) {
                                alert('Medicamento excluído!');
                                loadMedicamentosDoBanco();
                                loadAgendaDoBanco(usuarioAgendaAtualId); // Atualiza agenda pois pode ter sumido algo
                            } else {
                                const erro = await resp.json();
                                alert(erro.message || 'Erro ao excluir.');
                            }
                        } catch (error) { console.error(error); }
                    }
                };

                li.appendChild(spanTexto);
                li.appendChild(btnExcluir);
                listaMedicamentos.appendChild(li);

                // Preenche também o Select do Modal de Agendamento
                const option = document.createElement('option');
                option.value = med.Id;
                option.textContent = `${med.Nome} (${med.Dosagem})`;
                eventMedicamentoSelect.appendChild(option);
            });

        } catch (error) { console.error(error); }
    }

    // ---- 8. ABA AGENDA (LÓGICA PRINCIPAL) ----

    // Botão Limpar Toda a Agenda
    if (btnLimparAgenda) {
        btnLimparAgenda.addEventListener('click', async () => {
            if (confirm("TEM CERTEZA? Isso apagará TODOS os agendamentos desta agenda visível agora.")) {
                try {
                    await fetch(`http://localhost:5000/api/agenda/limpar/${usuarioAgendaAtualId}`, { method: 'DELETE' });
                    alert('Agenda limpa com sucesso!');
                    loadAgendaDoBanco(usuarioAgendaAtualId);
                } catch (error) { console.error(error); alert('Erro ao limpar agenda.'); }
            }
        });
    }

    // Salvar Novo Agendamento (Modal)
    eventoForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dateInput = document.getElementById('eventDate').value; // YYYY-MM-DD
        const timeInput = document.getElementById('eventTime').value; // HH:mm
        const medicamentoId = document.getElementById('eventMedicamento').value;
        const repeat = document.getElementById('repeatDaily').checked;

        if(!medicamentoId) { alert("Selecione um medicamento"); return; }

        // Segurança: Avisar se estiver agendando para outra pessoa
        if(usuarioAgendaAtualId != myUserId) {
            if(!confirm("Atenção: Você está criando um agendamento na agenda do seu PACIENTE. Deseja continuar?")) return;
        }

        // Lógica de Repetição (30 dias)
        const diasParaSalvar = repeat ? 30 : 1;
        let dataAtual = new Date(dateInput + 'T00:00:00');

        try {
            for(let i = 0; i < diasParaSalvar; i++) {
                const dataFormatada = dataAtual.toISOString().split('T')[0];
                
                await fetch('http://localhost:5000/api/agenda', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        usuarioId: usuarioAgendaAtualId, // Salva no ID de quem estiver selecionado no dropdown
                        medicamentoId: medicamentoId,
                        data: dataFormatada,
                        hora: timeInput
                    })
                });

                // Avança um dia
                dataAtual.setDate(dataAtual.getDate() + 1);
            }

            alert('Agendamento realizado!');
            modal.style.display = 'none';
            eventoForm.reset();
            loadAgendaDoBanco(usuarioAgendaAtualId); // Recarrega o calendário

        } catch (error) {
            console.error(error);
            alert('Erro ao agendar.');
        }
    });

    // Função que Busca a Agenda no Servidor
    async function loadAgendaDoBanco(idUsuarioAlvo) {
        try {
            const response = await fetch(`http://localhost:5000/api/agenda/${idUsuarioAlvo}`);
            const eventos = await response.json();
            renderCalendar(eventos); // Desenha o calendário com os dados recebidos
        } catch (error) { console.error(error); }
    }

    // Função que Desenha o Calendário Visualmente
    function renderCalendar(eventosBanco) {
        calendar.innerHTML = '';
        
        const date = new Date();
        const year = date.getFullYear();
        const month = date.getMonth(); // Mês atual (0 = Jan, 11 = Dez)

        const diasNoMes = new Date(year, month + 1, 0).getDate();
        const primeiroDiaSemana = new Date(year, month, 1).getDay();

        // Cabeçalho dos dias da semana
        const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        diasSemana.forEach(dia => {
            const div = document.createElement('div');
            div.classList.add('calendar-day', 'header');
            div.textContent = dia;
            calendar.appendChild(div);
        });

        // Dias vazios antes do dia 1
        for (let i = 0; i < primeiroDiaSemana; i++) {
            const empty = document.createElement('div');
            empty.classList.add('calendar-day', 'empty');
            calendar.appendChild(empty);
        }

        // Preenche os dias do mês
        for (let i = 1; i <= diasNoMes; i++) {
            const dayCell = document.createElement('div');
            dayCell.classList.add('calendar-day');
            
            const dayNumber = document.createElement('div');
            dayNumber.classList.add('day-number');
            dayNumber.textContent = i;
            dayCell.appendChild(dayNumber);

            // Formata a data deste dia (YYYY-MM-DD) para comparar com o banco
            const diaFormatado = String(i).padStart(2, '0');
            const mesFormatado = String(month + 1).padStart(2, '0');
            const dataCompleta = `${year}-${mesFormatado}-${diaFormatado}`;
            
            dayCell.dataset.date = dataCompleta;

            // Filtra os eventos que caem neste dia
            const eventosDoDia = eventosBanco.filter(e => {
                // O banco retorna data completa (2025-12-02T14:30:00...)
                return e.DataHora.startsWith(dataCompleta);
            });

            // Ordena por horário
            eventosDoDia.sort((a, b) => new Date(a.DataHora) - new Date(b.DataHora));

            // Adiciona as "etiquetas" dos remédios no dia
            eventosDoDia.forEach(ev => {
                const eventDiv = document.createElement('div');
                eventDiv.classList.add('day-event');
                
                const hora = new Date(ev.DataHora).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                eventDiv.textContent = `${hora} - ${ev.NomeMedicamento}`;
                
                dayCell.appendChild(eventDiv);
            });

            // Clique no dia abre o modal
            dayCell.addEventListener('click', () => {
                modal.style.display = 'block';
                document.getElementById('eventDate').value = dataCompleta;
            });

            calendar.appendChild(dayCell);
        }
    }

    // Fechar Modal
    closeModal.addEventListener('click', () => modal.style.display = 'none');
    window.addEventListener('click', (e) => {
        if (e.target == modal) modal.style.display = 'none';
    });
});
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { Connection, Request } = require('tedious');

const app = express();
app.use(cors());
app.use(express.json());

const config = {
  server: 'localhost', 
  authentication: {
    type: 'default',
    options: {
      userName: 'Aluno', 
      password: '123456' 
    }
  },
  options: {
    encrypt: false, 
    database: 'Main', 
    trustServerCertificate: true,
    rowCollectionOnRequestCompletion: true 
  }
};

// Função auxiliar para executar Query
function executeQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    const connection = new Connection(config);
    connection.on('connect', (err) => {
      if (err) return reject(err);
      
      const request = new Request(sql, (err, rowCount, rows) => {
        connection.close();
        if (err) return reject(err);
        
        const result = rows.map(row => {
          const obj = {};
          row.forEach(col => {
            obj[col.metadata.colName] = col.value;
          });
          return obj;
        });
        resolve(result);
      });

      params.forEach(p => {
        request.addParameter(p.name, p.type, p.value);
      });

      connection.execSql(request);
    });
    connection.connect();
  });
}

const TYPES = require('tedious').TYPES;

app.post('/api/cadastro', async (req, res) => {
  const { nome, email, senha, cpf, idade, tipoUsuario, emailResponsavel } = req.body;

  if (!nome || !email || !senha || !cpf) {
    return res.status(400).json({ message: 'Preencha os campos obrigatórios.' });
  }

  try {
    // Criptografa a senha antes de salvar
    const salt = await bcrypt.genSalt(10);
    const senhaHash = await bcrypt.hash(senha, salt);

    const sql = `
      INSERT INTO Usuarios (Nome, Email, Senha, CPF, Idade, TipoUsuario, EmailResponsavel) 
      VALUES (@nome, @email, @senha, @cpf, @idade, @tipoUsuario, @emailResponsavel)
    `;
    
    const params = [
      { name: 'nome', type: TYPES.NVarChar, value: nome },
      { name: 'email', type: TYPES.NVarChar, value: email },
      { name: 'senha', type: TYPES.NVarChar, value: senhaHash }, 
      { name: 'cpf', type: TYPES.NVarChar, value: cpf },
      { name: 'idade', type: TYPES.Int, value: Number(idade) },
      { name: 'tipoUsuario', type: TYPES.NVarChar, value: tipoUsuario },
      { name: 'emailResponsavel', type: TYPES.NVarChar, value: emailResponsavel || null }
    ];

    await executeQuery(sql, params);
    res.status(201).json({ message: 'Usuário cadastrado com sucesso!' });

  } catch (error) {
    console.error('Erro no cadastro:', error);
    if (error.message && error.message.includes('UNIQUE KEY')) {
      return res.status(409).json({ message: 'Email ou CPF já cadastrados.' });
    }
    res.status(500).json({ message: 'Erro ao conectar no banco.' });
  }
});

// --- 3. ROTA DE LOGIN (Nova) ---
app.post('/api/login', async (req, res) => {
    const { email, senha } = req.body;

    try {
        const sql = `SELECT * FROM Usuarios WHERE Email = @email`;
        const params = [{ name: 'email', type: TYPES.NVarChar, value: email }];
        
        const usuarios = await executeQuery(sql, params);

        if (usuarios.length === 0) {
            return res.status(401).json({ message: 'Email ou senha inválidos.' });
        }

        const usuario = usuarios[0];

        // Compara a senha digitada com a hash do banco
        const senhaValida = await bcrypt.compare(senha, usuario.Senha);
        if (!senhaValida) {
            return res.status(401).json({ message: 'Email ou senha inválidos.' });
        }

        // Remove a senha antes de enviar para o frontend (segurança)
        delete usuario.Senha;

        res.status(200).json({ 
            message: 'Login realizado!', 
            user: usuario 
        });

    } catch (error) {
        console.error('Erro no login:', error);
        res.status(500).json({ message: 'Erro interno.' });
    }
});

// --- 4. ROTA PARA SALVAR MEDICAMENTO ---
app.post('/api/medicamentos', async (req, res) => {
    const { usuarioId, nome, dosagem } = req.body;
    try {
        const sql = `INSERT INTO Medicamentos (UsuarioId, Nome, Dosagem) VALUES (@uid, @nome, @dosagem)`;
        const params = [
            { name: 'uid', type: TYPES.Int, value: usuarioId },
            { name: 'nome', type: TYPES.NVarChar, value: nome },
            { name: 'dosagem', type: TYPES.NVarChar, value: dosagem }
        ];
        await executeQuery(sql, params);
        res.status(201).json({ message: 'Medicamento salvo!' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Erro ao salvar medicamento' });
    }
});

// --- 5. ROTA PARA LISTAR MEDICAMENTOS ---
app.get('/api/medicamentos/:usuarioId', async (req, res) => {
    try {
        const sql = `SELECT * FROM Medicamentos WHERE UsuarioId = @uid`;
        const params = [{ name: 'uid', type: TYPES.Int, value: req.params.usuarioId }];
        const result = await executeQuery(sql, params);
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Erro ao buscar medicamentos' });
    }
});

// --- 6. ROTA PARA SALVAR AGENDAMENTO ---
app.post('/api/agenda', async (req, res) => {
    const { usuarioId, medicamentoId, data, hora } = req.body;
    try {
        const dataHoraCombinada = `${data} ${hora}:00`;

        const sql = `INSERT INTO Agenda (UsuarioId, MedicamentoId, DataHora, Realizado) VALUES (@uid, @medId, @dataHora, 0)`;
        const params = [
            { name: 'uid', type: TYPES.Int, value: usuarioId },
            { name: 'medId', type: TYPES.Int, value: medicamentoId },
            { name: 'dataHora', type: TYPES.DateTime, value: new Date(dataHoraCombinada) }
        ];
        await executeQuery(sql, params);
        res.status(201).json({ message: 'Agendado!' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Erro ao agendar' });
    }
});

// --- 7. ROTA PARA BUSCAR AGENDA ---
app.get('/api/agenda/:usuarioId', async (req, res) => {
    try {
        const sql = `
            SELECT A.Id, A.DataHora, A.Realizado, M.Nome as NomeMedicamento 
            FROM Agenda A
            JOIN Medicamentos M ON A.MedicamentoId = M.Id
            WHERE A.UsuarioId = @uid
        `;
        const params = [{ name: 'uid', type: TYPES.Int, value: req.params.usuarioId }];
        const result = await executeQuery(sql, params);
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Erro ao buscar agenda' });
    }
});

// --- 8. ROTA PARA LIMPAR AGENDA DO USUÁRIO ---
app.delete('/api/agenda/limpar/:usuarioId', async (req, res) => {
    try {
        const sql = `DELETE FROM Agenda WHERE UsuarioId = @uid`;
        const params = [{ name: 'uid', type: TYPES.Int, value: req.params.usuarioId }];
        
        await executeQuery(sql, params);
        res.status(200).json({ message: 'Agenda limpa com sucesso!' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Erro ao limpar agenda' });
    }
});

// --- 9. ROTA PARA EXCLUIR UM MEDICAMENTO ESPECÍFICO ---
app.delete('/api/medicamentos/:id', async (req, res) => {
    try {
        const id = req.params.id;

        const sql = `DELETE FROM Medicamentos WHERE Id = @id`;
        const params = [{ name: 'id', type: TYPES.Int, value: id }];
        
        await executeQuery(sql, params);
        res.status(200).json({ message: 'Medicamento excluído!' });
    } catch (err) {
        console.error(err);
      
        if(err.message.includes('REFERENCE constraint')) {
            return res.status(400).json({ message: 'Não é possível excluir: Este medicamento tem agendamentos marcados.' });
        }
        res.status(500).json({ message: 'Erro ao excluir medicamento.' });
    }
});

app.get('/api/meus-pacientes/:emailResponsavel', async (req, res) => {
    try {
        // Busca ID e Nome de quem cadastrou este email como responsável
        const sql = `SELECT Id, Nome FROM Usuarios WHERE EmailResponsavel = @email`;
        const params = [{ name: 'email', type: TYPES.NVarChar, value: req.params.emailResponsavel }];
        
        const result = await executeQuery(sql, params);
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Erro ao buscar pacientes vinculados.' });
    }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
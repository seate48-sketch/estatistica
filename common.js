// common.js - Funções compartilhadas do sistema SEATE (VERSÃO CORRIGIDA)

// ==================== SUPABASE CONFIG ====================
const SUPABASE_URL = 'https://jkkmwdqvevbqxpxcojgn.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impra213ZHF2ZXZicXhweGNvamduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI1OTY3MDEsImV4cCI6MjA5ODE3MjcwMX0.Zok9UHWIn7k9GdcvEVTjy5AoNLHzaavTHcsbileeHX0';

let usarSupabase = false;
let supabaseClient = null;

// ==================== INICIALIZAÇÃO DO SUPABASE (COM RETRY) ====================
function initSupabase() {
    try {
        if (typeof supabase !== 'undefined' && supabase.createClient) {
            supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            usarSupabase = true;
            console.log('✅ Supabase conectado com sucesso!');
            console.log('📊 Modo: Supabase (nuvem)');
            return true;
        }
        
        if (typeof createClient !== 'undefined') {
            supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            usarSupabase = true;
            console.log('✅ Supabase conectado com sucesso! (createClient)');
            console.log('📊 Modo: Supabase (nuvem)');
            return true;
        }
        
        console.warn('⚠️ Biblioteca do Supabase não encontrada. Tentando novamente...');
        setTimeout(function() {
            console.log('🔄 Tentando reconectar ao Supabase...');
            if (typeof supabase !== 'undefined' && supabase.createClient) {
                supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
                usarSupabase = true;
                console.log('✅ Supabase conectado com sucesso! (retry)');
                if (typeof carregarDados === 'function') {
                    carregarDados();
                }
            } else if (typeof createClient !== 'undefined') {
                supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
                usarSupabase = true;
                console.log('✅ Supabase conectado com sucesso! (retry createClient)');
                if (typeof carregarDados === 'function') {
                    carregarDados();
                }
            } else {
                console.warn('❌ Supabase não disponível após retry. Usando localStorage.');
                usarSupabase = false;
            }
        }, 500);
        
        return false;
        
    } catch (e) {
        console.warn('❌ Erro ao conectar Supabase:', e.message);
        console.warn('💾 Usando localStorage como fallback.');
        usarSupabase = false;
        return false;
    }
}

// ==================== DADOS GLOBAIS ====================
const atividadesPadrao = [
    "ATEND TELEFONICO", "ATEND PRESENCIAL", "ATEND POR E-MAIL", 
    "CAD PARTES E ADV NO PJE-E-PROC", "BAIXA ARQUIVOS E-PROC", "CERT DE MILITANCIA", 
    "CERT DE OBJETO E PE", "CERT DE AUTOR", "ANALISE PROCESSUAL", 
    "DESARQUIVAMENTO DE PROCESSOS", "ENCAMINHAMENTO DE PROCESSOS A REPROGRAFIA", 
    "ATEND REALIZADOS PELA LUCY", "CONSULTA PROCESSUAL", "MALOTE DIGITAL", 
    "PROTOCOLO PETICOES", "TERMO DE COMPARECIMENTO"
];

let atividades = [];
let servidores = [];
let lotacoes = [];
let bloqueios = {};
let atribuicoes = {};
let mesConfigurado = new Date().getMonth();
let anoConfigurado = new Date().getFullYear();
let listaVisualizacao = [];
let dadosEstatisticos = {};

// Variáveis temporárias para modais
var edicaoServidorTemp = {index: null};
var edicaoAtividadeTemp = {servidor: null, atividadeAntiga: null};
var edicaoVisTemp = {servidor: null, atividadeAntiga: null, cardIndex: null};
var servidorAtualmenteSelecionado = null;
var anoEstatisticaSelecionado = null;

// ==================== FUNÇÃO PRINCIPAL: SALVAR SERVIDORES (COM SUPABASE) ====================
async function salvarServidores() {
    try {
        localStorage.setItem("seate_servidores", JSON.stringify(servidores));
        localStorage.setItem("seate_lotacoes", JSON.stringify(lotacoes));
        localStorage.setItem("seate_bloqueios", JSON.stringify(bloqueios));
        console.log('✅ Servidores salvos no localStorage:', servidores.length);
        
        if (!usarSupabase || !supabaseClient) {
            console.warn('⚠️ Supabase não disponível. Dados salvos apenas no localStorage.');
            return;
        }
        
        console.log('📤 Enviando servidores para o Supabase...');
        let sucessos = 0;
        let erros = 0;
        
        for (let i = 0; i < servidores.length; i++) {
            const nome = servidores[i];
            const lotacao = lotacoes[i] || 'SEATE';
            const bloqueado = bloqueios[nome] || false;
            
            try {
                const { error } = await supabaseClient
                    .from('servidores')
                    .upsert({
                        nome: nome,
                        lotacao: lotacao,
                        bloqueado: bloqueado
                    }, { onConflict: 'nome' });
                
                if (error) {
                    erros++;
                    console.error('❌ Erro ao salvar servidor "' + nome + '":', error.message);
                } else {
                    sucessos++;
                }
            } catch (e) {
                erros++;
                console.error('❌ Erro ao salvar servidor "' + nome + '":', e.message);
            }
        }
        
        console.log('📊 Resumo: ' + sucessos + ' servidores salvos, ' + erros + ' erros.');
        
    } catch (e) {
        console.error('❌ Erro CRÍTICO ao sincronizar servidores:', e.message);
    }
}

// ==================== FUNÇÕES DE SALVAMENTO (WRAPPERS) ====================
async function salvarLotacoes() {
    try {
        localStorage.setItem("seate_lotacoes", JSON.stringify(lotacoes));
        await salvarServidores();
    } catch (e) {
        console.error('❌ Erro em salvarLotacoes:', e.message);
    }
}

async function salvarBloqueios() {
    try {
        localStorage.setItem("seate_bloqueios", JSON.stringify(bloqueios));
        await salvarServidores();
    } catch (e) {
        console.error('❌ Erro em salvarBloqueios:', e.message);
    }
}

async function salvarAtividades() {
    try {
        localStorage.setItem("seate_atividades", JSON.stringify(atividades));
        
        if (!usarSupabase || !supabaseClient) return;
        
        try {
            let sucessos = 0;
            for (let i = 0; i < atividades.length; i++) {
                const { error } = await supabaseClient
                    .from('atividades')
                    .upsert({
                        nome: atividades[i],
                        ordem: i
                    }, { onConflict: 'nome' });
                if (!error) sucessos++;
            }
            console.log('✅ Atividades salvas no Supabase:', sucessos);
        } catch (e) {
            console.error('❌ Erro ao salvar atividades no Supabase:', e.message);
        }
    } catch (e) {
        console.error('❌ Erro em salvarAtividades:', e.message);
    }
}

async function salvarAtribuicoes() {
    try {
        localStorage.setItem("seate_atribuicoes", JSON.stringify(atribuicoes));
        
        if (!usarSupabase || !supabaseClient) return;
        
        try {
            await supabaseClient.from('atribuicoes').delete().neq('id', 0);
            let count = 0;
            for (const atividade in atribuicoes) {
                for (const servidor of atribuicoes[atividade]) {
                    const { error } = await supabaseClient
                        .from('atribuicoes')
                        .insert({
                            atividade: atividade,
                            servidor: servidor
                        });
                    if (!error) count++;
                }
            }
            console.log('✅ Atribuições salvas no Supabase:', count);
        } catch (e) {
            console.error('❌ Erro ao salvar atribuições no Supabase:', e.message);
        }
    } catch (e) {
        console.error('❌ Erro em salvarAtribuicoes:', e.message);
    }
}

async function salvarTudo() {
    try {
        await salvarServidores();
        await salvarAtividades();
        await salvarAtribuicoes();
        salvarDadosEstatisticos();
        console.log('🎉 Todos os dados foram salvos!');
    } catch (e) {
        console.error('❌ Erro em salvarTudo:', e.message);
    }
}

// ==================== FUNÇÕES DE CARREGAMENTO ====================
async function carregarDados() {
    try {
        if (!usarSupabase || !supabaseClient) {
            initSupabase();
        }
        
        if (usarSupabase && supabaseClient) {
            console.log('📊 Buscando dados do Supabase...');
            
            try {
                const { data: servidoresData, error: servError } = await supabaseClient
                    .from('servidores')
                    .select('*')
                    .order('nome');
                
                if (!servError && servidoresData && servidoresData.length > 0) {
                    servidores = servidoresData.map(s => s.nome);
                    lotacoes = servidoresData.map(s => s.lotacao);
                    bloqueios = {};
                    for (const s of servidoresData) {
                        bloqueios[s.nome] = s.bloqueado || false;
                    }
                    console.log('✅ Servidores carregados do Supabase:', servidores.length);
                } else {
                    console.warn('⚠️ Nenhum servidor no Supabase. Usando localStorage.');
                    carregarDadosLocal();
                    return;
                }
            } catch (e) {
                console.warn('⚠️ Erro ao carregar servidores:', e.message);
                carregarDadosLocal();
                return;
            }
            
            try {
                const { data: atividadesData, error: ativError } = await supabaseClient
                    .from('atividades')
                    .select('*')
                    .order('ordem');
                
                if (!ativError && atividadesData && atividadesData.length > 0) {
                    atividades = atividadesData.map(a => a.nome);
                    console.log('✅ Atividades carregadas do Supabase:', atividades.length);
                } else {
                    console.warn('⚠️ Nenhuma atividade no Supabase. Usando localStorage.');
                    carregarDadosLocal();
                    return;
                }
            } catch (e) {
                console.warn('⚠️ Erro ao carregar atividades:', e.message);
                carregarDadosLocal();
                return;
            }
            
            try {
                const { data: atribData, error: atribError } = await supabaseClient
                    .from('atribuicoes')
                    .select('*');
                
                if (!atribError && atribData) {
                    atribuicoes = {};
                    for (const item of atribData) {
                        if (!atribuicoes[item.atividade]) {
                            atribuicoes[item.atividade] = [];
                        }
                        atribuicoes[item.atividade].push(item.servidor);
                    }
                    console.log('✅ Atribuições carregadas do Supabase');
                }
            } catch (e) {
                console.warn('⚠️ Erro ao carregar atribuições:', e.message);
            }
            
            const storedMes = localStorage.getItem("seate_mes_config");
            const storedAno = localStorage.getItem("seate_ano_config");
            if (storedMes) mesConfigurado = parseInt(storedMes);
            if (storedAno) anoConfigurado = parseInt(storedAno);
            
            carregarDadosEstatisticos();
            console.log('✅ Dados carregados do Supabase com sucesso!');
            
            if (typeof atualizarSelects === 'function') {
                atualizarSelects();
            }
            
            return;
        }
        
        console.log('💾 Usando localStorage como fallback.');
        carregarDadosLocal();
        
        if (typeof atualizarSelects === 'function') {
            atualizarSelects();
        }
        
    } catch (e) {
        console.warn('❌ Erro ao carregar dados do Supabase:', e.message);
        console.warn('💾 Usando localStorage como fallback.');
        carregarDadosLocal();
        
        if (typeof atualizarSelects === 'function') {
            atualizarSelects();
        }
    }
}

function carregarDadosLocal() {
    try {
        const storedAtividades = localStorage.getItem("seate_atividades");
        atividades = storedAtividades ? JSON.parse(storedAtividades) : [...atividadesPadrao];
        if(!storedAtividades) localStorage.setItem("seate_atividades", JSON.stringify(atividades));
        
        const storedServidores = localStorage.getItem("seate_servidores");
        const storedLotacoes = localStorage.getItem("seate_lotacoes");
        if(storedServidores && storedLotacoes) {
            servidores = JSON.parse(storedServidores);
            lotacoes = JSON.parse(storedLotacoes);
        } else {
            servidores = [];
            lotacoes = [];
            localStorage.setItem("seate_servidores", JSON.stringify(servidores));
            localStorage.setItem("seate_lotacoes", JSON.stringify(lotacoes));
        }
        
        const storedBloqueios = localStorage.getItem("seate_bloqueios");
        bloqueios = storedBloqueios ? JSON.parse(storedBloqueios) : {};
        if(!storedBloqueios) localStorage.setItem("seate_bloqueios", JSON.stringify(bloqueios));
        
        const storedAtribuicoes = localStorage.getItem("seate_atribuicoes");
        atribuicoes = storedAtribuicoes ? JSON.parse(storedAtribuicoes) : {};
        if(!storedAtribuicoes) localStorage.setItem("seate_atribuicoes", JSON.stringify(atribuicoes));
        
        const storedMes = localStorage.getItem("seate_mes_config");
        const storedAno = localStorage.getItem("seate_ano_config");
        if(storedMes) mesConfigurado = parseInt(storedMes);
        if(storedAno) anoConfigurado = parseInt(storedAno);
        
        carregarDadosEstatisticos();
        console.log('✅ Dados carregados do localStorage');
    } catch (e) {
        console.warn('Erro ao carregar dados:', e.message);
    }
}

// ==================== FUNÇÕES DE PERSISTÊNCIA (ESTATÍSTICAS) ====================
function salvarDadosEstatisticos() {
    try {
        localStorage.setItem("seate_dados_estatisticos", JSON.stringify(dadosEstatisticos));
    } catch (e) {
        console.warn('Erro ao salvar dados estatísticos:', e.message);
    }
}

function carregarDadosEstatisticos() {
    try {
        var stored = localStorage.getItem("seate_dados_estatisticos");
        if (stored) {
            dadosEstatisticos = JSON.parse(stored);
        } else {
            dadosEstatisticos = {};
            var anos = ["2022", "2023", "2024", "2025"];
            for (var i = 0; i < anos.length; i++) {
                dadosEstatisticos[anos[i]] = {};
            }
            salvarDadosEstatisticos();
        }
    } catch(e) {
        console.warn('Erro ao carregar dados estatísticos:', e.message);
        dadosEstatisticos = {};
        var anos = ["2022", "2023", "2024", "2025"];
        for (var i = 0; i < anos.length; i++) {
            dadosEstatisticos[anos[i]] = {};
        }
        salvarDadosEstatisticos();
    }
}

function getDadosEstatisticosAno(ano) {
    try {
        if (!dadosEstatisticos[ano]) {
            dadosEstatisticos[ano] = {};
            salvarDadosEstatisticos();
        }
        return dadosEstatisticos[ano];
    } catch(e) {
        console.warn('Erro em getDadosEstatisticosAno:', e.message);
        return {};
    }
}

// ==================== FUNÇÃO getDadosAtividadeAno ====================
function getDadosAtividadeAno(ano, atividade) {
    try {
        if (!dadosEstatisticos[ano]) {
            dadosEstatisticos[ano] = {};
        }
        if (!dadosEstatisticos[ano][atividade]) {
            dadosEstatisticos[ano][atividade] = {
                "Janeiro": 0, "Fevereiro": 0, "Marco": 0, "Abril": 0,
                "Maio": 0, "Junho": 0, "Julho": 0, "Agosto": 0,
                "Setembro": 0, "Outubro": 0, "Novembro": 0, "Dezembro": 0,
                "Total": 0
            };
            salvarDadosEstatisticos();
        }
        return dadosEstatisticos[ano][atividade];
    } catch(e) {
        console.warn('Erro em getDadosAtividadeAno:', e.message);
        return { "Total": 0 };
    }
}

// ==================== FUNÇÃO recalcularTotalLinha ====================
function recalcularTotalLinha(input) {
    try {
        var atividade = input.getAttribute('data-atividade');
        var ano = anoEstatisticaSelecionado || "2024";
        var dadosAtiv = getDadosAtividadeAno(ano, atividade);
        var meses = ["Janeiro","Fevereiro","Marco","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
        
        var inputs = document.querySelectorAll('.input-mes-estatistica');
        var total = 0;
        for (var i = 0; i < inputs.length; i++) {
            var inp = inputs[i];
            if (inp.getAttribute('data-atividade') === atividade) {
                var mes = inp.getAttribute('data-mes');
                var valor = parseInt(inp.value) || 0;
                dadosAtiv[mes] = valor;
                total += valor;
            }
        }
        
        dadosAtiv["Total"] = total;
        
        var rows = document.querySelectorAll('#listaAtividadesEstatistica tbody tr');
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];
            var nomeAtiv = row.querySelector('td:first-child')?.innerText;
            if (nomeAtiv === atividade) {
                var totalCell = row.querySelector('td:last-child');
                if (totalCell) {
                    totalCell.innerText = total;
                }
                break;
            }
        }
        return total;
    } catch(e) {
        console.warn('Erro ao recalcular total:', e.message);
        return 0;
    }
}

function calcularTotalAtividade(dados) {
    try {
        var meses = ["Janeiro","Fevereiro","Marco","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
        var total = 0;
        for (var i = 0; i < meses.length; i++) {
            total += dados[meses[i]] || 0;
        }
        dados["Total"] = total;
        return total;
    } catch(e) {
        console.warn('Erro em calcularTotalAtividade:', e.message);
        return 0;
    }
}

function salvarConfigMes() {
    try {
        mesConfigurado = parseInt(document.getElementById("configMes").value);
        anoConfigurado = parseInt(document.getElementById("configAno").value);
        localStorage.setItem("seate_mes_config", mesConfigurado);
        localStorage.setItem("seate_ano_config", anoConfigurado);
        atualizarDisplayMes();
        if(typeof atualizarListaFuncionariosPrincipal === 'function') atualizarListaFuncionariosPrincipal();
        feedback("Configuração salva!");
    } catch(e) {
        console.warn('Erro ao salvar configuração do mês:', e.message);
        feedback("Erro ao salvar configuração!");
    }
}

// ==================== FUNÇÕES AUXILIARES ====================
function getStatusServidor(nome) { 
    try {
        return bloqueios[nome] === true ? "bloqueado" : "liberado"; 
    } catch(e) { return "liberado"; }
}

function getLotacaoServidor(nome) { 
    try {
        var idx = servidores.indexOf(nome); 
        return idx !== -1 ? lotacoes[idx] : "SEATE"; 
    } catch(e) { return "SEATE"; }
}

function gerarLink(nome) {
    try {
        var nomeUrl = encodeURIComponent(nome);
        var caminhoAtual = window.location.pathname;
        var partes = caminhoAtual.split('/');
        partes[partes.length - 1] = 'registro.html';
        var novoCaminho = partes.join('/');
        return window.location.origin + novoCaminho + "?user=" + nomeUrl;
    } catch(e) {
        return "registro.html";
    }
}

function copiarLink(nome) { 
    try {
        navigator.clipboard.writeText(gerarLink(nome)).then(function() {
            feedback("Link copiado!");
        }).catch(function() {
            feedback("Erro!");
        });
    } catch(e) {
        feedback("Erro ao copiar link");
    }
}

function acessarRegistro(nome) { 
    try {
        window.open(gerarLink(nome), "_blank"); 
    } catch(e) {
        feedback("Erro ao abrir registro");
    }
}

function toggleBloqueio(nome) { 
    try {
        bloqueios[nome] = !bloqueios[nome]; 
        salvarServidores();
        if(typeof renderizarServidores === 'function') renderizarServidores(); 
        if(typeof atualizarListaFuncionariosPrincipal === 'function') atualizarListaFuncionariosPrincipal(); 
        feedback("Status alterado!"); 
    } catch(e) {
        console.warn('Erro ao alternar bloqueio:', e.message);
        feedback("Erro ao alterar status!");
    }
}

function verificarPreenchimento(nome) {
    try {
        var chave = "seate_v5_" + nome;
        var registros = localStorage.getItem(chave);
        if(!registros) return false;
        var dados = JSON.parse(registros);
        var mesStr = String(mesConfigurado + 1).padStart(2,"0");
        var anoMesBusca = anoConfigurado + "-" + mesStr;
        for(var data in dados) {
            if(data.startsWith(anoMesBusca) && dados[data]?.atividades && Object.keys(dados[data].atividades).length > 0) {
                return true;
            }
        }
        return false;
    } catch(e) {
        return false;
    }
}

function feedback(msg) { 
    try {
        var fb = document.createElement("div"); 
        fb.innerText = msg; 
        fb.style.cssText = "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#1F4E79;color:white;padding:10px 20px;border-radius:40px;z-index:2000;"; 
        document.body.appendChild(fb); 
        setTimeout(function() { 
            try { fb.remove(); } catch(e) {} 
        }, 2500); 
    } catch(e) {}
}

// ==================== FUNÇÕES DE DISPLAY ====================
function atualizarDisplayMes() {
    try {
        const meses = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
        var displayElement = document.getElementById("mesConfiguradoDisplay");
        var configMesElement = document.getElementById("configMes");
        var configAnoElement = document.getElementById("configAno");
        if(displayElement) displayElement.innerHTML = `Mês atual: ${meses[mesConfigurado]}/${anoConfigurado}`;
        if(configMesElement) configMesElement.value = mesConfigurado;
        if(configAnoElement) configAnoElement.value = anoConfigurado;
    } catch(e) {
        console.warn('Erro ao atualizar display do mês:', e.message);
    }
}

// ==================== FUNÇÕES DE MODAIS ====================
function fecharModalEdicaoServidor() { 
    try { document.getElementById("modalEdicaoServidor").style.display = "none"; } catch(e) {} 
}

function fecharModalEdicao() { 
    try { document.getElementById("modalEdicaoAtividade").style.display = "none"; } catch(e) {} 
}

function fecharModalEdicaoVisualizacao() { 
    try { document.getElementById("modalEdicaoVisualizacao").style.display = "none"; } catch(e) {} 
}

function fecharModalEstatistica() {
    try { document.getElementById("modalEstatistica").style.display = "none"; } catch(e) {}
}

// ==================== FUNÇÕES DE ATUALIZAÇÃO DE SELECTS ====================
function atualizarSelects() {
    try {
        var selAtiv = document.getElementById("selectAtividadeAtribuir"); 
        if(selAtiv) { 
            var html = '<option value="">Selecione</option>'; 
            for(var i=0; i<atividades.length; i++) {
                html += `<option value="${atividades[i].replace(/"/g, '&quot;')}">${atividades[i]}</option>`; 
            }
            selAtiv.innerHTML = html; 
        }
        
        var selServ = document.getElementById("selectServidorAtribuir"); 
        if(selServ) { 
            var html = '<option value="">Selecione</option>'; 
            for(var i=0; i<servidores.length; i++) {
                html += `<option value="${servidores[i].replace(/"/g, '&quot;')}">${servidores[i]} (${lotacoes[i]})</option>`;
            }
            selServ.innerHTML = html; 
        }
        
        var modalSel = document.getElementById("modalNovaAtividade"); 
        if(modalSel) { 
            var html = ''; 
            for(var i=0; i<atividades.length; i++) {
                html += `<option value="${atividades[i].replace(/"/g, '&quot;')}">${atividades[i]}</option>`;
            }
            modalSel.innerHTML = html; 
        }
        
        var modalVisSel = document.getElementById("modalVisNovaAtividade");
        if(modalVisSel) { 
            var html = ''; 
            for(var i=0; i<atividades.length; i++) {
                html += `<option value="${atividades[i].replace(/"/g, '&quot;')}">${atividades[i]}</option>`;
            }
            modalVisSel.innerHTML = html; 
        }
        
        var selectsRapidos = document.querySelectorAll('.atribuicao-rapida-container select');
        if(selectsRapidos.length > 0) {
            var storedBloqueios = localStorage.getItem("seate_bloqueios");
            var bloqueios = storedBloqueios ? JSON.parse(storedBloqueios) : {};
            
            for(var s = 0; s < selectsRapidos.length; s++) {
                var select = selectsRapidos[s];
                var currentVal = select.value;
                var html = '<option value="">Selecione</option>';
                for(var j = 0; j < servidores.length; j++) {
                    var servNome = servidores[j];
                    var estaBloqueado = bloqueios[servNome] === true;
                    var lotacao = lotacoes[j] || "SEATE";
                    var label = servNome + " (" + lotacao + ")";
                    if(estaBloqueado) {
                        label += " 🔒";
                    }
                    html += '<option value="' + servNome.replace(/"/g, '&quot;') + '"' + (estaBloqueado ? ' style="color:#999;font-style:italic;"' : '') + '>' + label + '</option>';
                }
                select.innerHTML = html;
                if(currentVal && servidores.indexOf(currentVal) !== -1) {
                    select.value = currentVal;
                }
            }
        }
        
    } catch(e) {
        console.warn('Erro ao atualizar selects:', e.message);
    }
}

function atualizarSelectVisualizacao() { 
    try {
        var sel = document.getElementById("selectServidorVisualizar"); 
        if(sel) { 
            var html = '<option value="">Selecione...</option>'; 
            for(var i=0; i<servidores.length; i++) {
                html += `<option value="${servidores[i].replace(/"/g, '&quot;')}">${servidores[i]} (${lotacoes[i]})</option>`;
            }
            sel.innerHTML = html; 
        } 
    } catch(e) {
        console.warn('Erro ao atualizar select visualização:', e.message);
    }
}

// ==================== FUNÇÕES DE ATRIBUIÇÕES ====================
function atualizarQuadroAtividadesServidor() { 
    try {
        var serv = document.getElementById("selectServidorAtribuir").value; 
        var div = document.getElementById("listaAtividadesExistentes"); 
        if(!serv) { 
            if(div) div.innerHTML = '<span class="sem-atividades">Selecione um servidor</span>'; 
            return; 
        } 
        var ativs = []; 
        for(var a in atribuicoes) {
            if(atribuicoes[a].indexOf(serv) !== -1) ativs.push(a); 
        }
        if(ativs.length === 0) { 
            if(div) div.innerHTML = '<span class="sem-atividades">Nenhuma atividade</span>'; 
        } else { 
            var html = ""; 
            for(var i=0; i<ativs.length; i++) {
                html += `<span class="preview-badge">${ativs[i]}</span>`;
            }
            if(div) div.innerHTML = html; 
        } 
    } catch(e) {
        console.warn('Erro ao atualizar quadro de atividades:', e.message);
    }
}

function renderizarListaServidoresAtribuicoes() { 
    try {
        var container = document.getElementById("listaServidoresAtribuicoes"); 
        if(!container) return; 
        var search = document.getElementById("searchServidorAtribuicoes")?.value.toLowerCase() || ""; 
        var filtrados = []; 
        for(var i=0; i<servidores.length; i++) {
            if(servidores[i].toLowerCase().indexOf(search) !== -1) filtrados.push(servidores[i]); 
        }
        if(filtrados.length === 0) { 
            container.innerHTML = '<div style="padding:20px;text-align:center;color:#888;">Nenhum encontrado</div>'; 
            return; 
        } 
        var html = ""; 
        for(var i=0; i<filtrados.length; i++) { 
            var nome = filtrados[i];
            var lot = getLotacaoServidor(nome);
            var qtd = 0; 
            for(var a in atribuicoes) {
                if(atribuicoes[a].indexOf(nome) !== -1) qtd++; 
            }
            var ativo = (servidorAtualmenteSelecionado === nome) ? 'ativo' : '';
            html += `<div class="item-servidor ${ativo}" onclick="selecionarServidorAtribuicoes('${nome.replace(/'/g,"\\'")}')">`;
            html += `<div class="servidor-info"><span class="servidor-nome">${nome}</span><span class="servidor-lotacao">Lotação: ${lot}</span></div>`;
            html += `<span class="servidor-qtd">${qtd} atividades</span>`;
            html += `</div>`; 
        } 
        container.innerHTML = html; 
    } catch(e) {
        console.warn('Erro ao renderizar lista de servidores:', e.message);
    }
}

function selecionarServidorAtribuicoes(nome) { 
    try {
        servidorAtualmenteSelecionado = nome; 
        renderizarListaServidoresAtribuicoes(); 
        var ativs = []; 
        for(var a in atribuicoes) {
            if(atribuicoes[a].indexOf(nome) !== -1) ativs.push(a); 
        }
        var tituloElement = document.getElementById("tituloServidorSelecionado");
        var listaElement = document.getElementById("listaAtividadesServidorSelecionado");
        if(tituloElement) tituloElement.innerHTML = `Atividades de ${nome} (Lotação: ${getLotacaoServidor(nome)})`; 
        if(!listaElement) return;
        if(ativs.length === 0) {
            listaElement.innerHTML = '<span class="sem-atividades">Nenhuma atividade</span>'; 
        } else { 
            var html = ""; 
            for(var i=0; i<ativs.length; i++) { 
                html += `<div class="item-atividade-com-acoes"><span class="item-atividade-nome">${ativs[i]}</span><div class="item-atividade-acoes"><button class="btn-acao-pequeno" onclick="abrirModalEdicao('${nome.replace(/'/g,"\\'")}','${ativs[i].replace(/'/g,"\\'")}')">Editar</button><button class="btn-excluir-pequeno" onclick="excluirAtividadeDoServidor('${nome.replace(/'/g,"\\'")}','${ativs[i].replace(/'/g,"\\'")}')">Excluir</button></div></div>`; 
            }
            listaElement.innerHTML = html; 
        } 
    } catch(e) {
        console.warn('Erro ao selecionar servidor:', e.message);
    }
}

function excluirAtividadeDoServidor(serv, ativ) { 
    try {
        if(confirm(`Excluir "${ativ}" de ${serv}?`)) { 
            var lista = atribuicoes[ativ] || []; 
            atribuicoes[ativ] = lista.filter(function(s) { return s !== serv; }); 
            if(atribuicoes[ativ].length === 0) delete atribuicoes[ativ]; 
            salvarAtribuicoes(); 
            feedback("Removida!"); 
            renderizarListaServidoresAtribuicoes(); 
            if(servidorAtualmenteSelecionado === serv) selecionarServidorAtribuicoes(serv); 
            if(typeof renderizarAtribuicoes === 'function') renderizarAtribuicoes(); 
            if(typeof atualizarEstatisticas === 'function') atualizarEstatisticas(); 
            if(typeof renderizarListaVisualizacao === 'function') renderizarListaVisualizacao(); 
            if(typeof atualizarListaFuncionariosPrincipal === 'function') atualizarListaFuncionariosPrincipal(); 
        } 
    } catch(e) {
        console.warn('Erro ao excluir atividade do servidor:', e.message);
        feedback("Erro ao excluir atividade!");
    }
}

function renderizarAtribuicoes() { 
    try {
        var tbody = document.getElementById("corpoAtribuicoes"); 
        if(!tbody) return; 
        var entries = []; 
        for(var a in atribuicoes) {
            entries.push({atividade:a, servidores:atribuicoes[a]}); 
        }
        if(entries.length === 0) { 
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;">Nenhuma atribuição</td></tr>'; 
            return; 
        } 
        var html = ""; 
        for(var i=0; i<entries.length; i++) { 
            var servsHtml = ""; 
            for(var j=0; j<entries[i].servidores.length; j++) {
                servsHtml += `<span class="funcionario-tag">${entries[i].servidores[j]}<span class="lotacao-tag">${getLotacaoServidor(entries[i].servidores[j])}</span></span>`;
            }
            html += `<tr><td><span class="badge-atividade badge">${entries[i].atividade}</span></td><td>${servsHtml}</td><td class="acoes-cell"><button class="btn-excluir-circular" onclick="removerAtribuicao('${entries[i].atividade.replace(/'/g,"\\'")}')">Excluir</button></td></tr>`; 
        } 
        tbody.innerHTML = html; 
    } catch(e) {
        console.warn('Erro ao renderizar atribuições:', e.message);
    }
}

function removerAtribuicao(ativ) { 
    try {
        if(confirm(`Remover todas as atribuições de "${ativ}"?`)) { 
            delete atribuicoes[ativ]; 
            salvarAtribuicoes(); 
            renderizarListaServidoresAtribuicoes(); 
            renderizarAtribuicoes(); 
            if(servidorAtualmenteSelecionado) selecionarServidorAtribuicoes(servidorAtualmenteSelecionado); 
            if(typeof atualizarEstatisticas === 'function') atualizarEstatisticas(); 
            if(typeof renderizarListaVisualizacao === 'function') renderizarListaVisualizacao(); 
            if(typeof atualizarListaFuncionariosPrincipal === 'function') atualizarListaFuncionariosPrincipal(); 
            feedback("Removidas!"); 
        } 
    } catch(e) {
        console.warn('Erro ao remover atribuição:', e.message);
        feedback("Erro ao remover atribuição!");
    }
}

// ==================== FUNÇÕES DE MODAIS DE EDIÇÃO ====================
function abrirModalEdicao(serv, ativ) { 
    try {
        edicaoAtividadeTemp = {servidor: serv, atividadeAntiga: ativ}; 
        document.getElementById("modalServidorNome").value = serv; 
        document.getElementById("modalAtividadeAtual").value = ativ; 
        var sel = document.getElementById("modalNovaAtividade"); 
        var html = ''; 
        for(var i=0; i<atividades.length; i++) {
            if(atividades[i] !== ativ) html += `<option value="${atividades[i].replace(/"/g,'&quot;')}">${atividades[i]}</option>`;
        }
        sel.innerHTML = html; 
        document.getElementById("modalEdicaoAtividade").style.display = "block"; 
    } catch(e) {
        console.warn('Erro ao abrir modal de edição:', e.message);
    }
}

function confirmarEdicaoAtividade() { 
    try {
        var nova = document.getElementById("modalNovaAtividade").value; 
        if(!nova) { feedback("Selecione nova atividade!"); return; } 
        var serv = edicaoAtividadeTemp.servidor;
        var antiga = edicaoAtividadeTemp.atividadeAntiga; 
        var listaAntiga = atribuicoes[antiga] || []; 
        atribuicoes[antiga] = listaAntiga.filter(function(s) { return s !== serv; }); 
        if(atribuicoes[antiga].length === 0) delete atribuicoes[antiga]; 
        var listaNova = atribuicoes[nova] || []; 
        if(listaNova.indexOf(serv) === -1) {
            listaNova.push(serv); 
        } else { 
            feedback("Já possui esta atividade!"); 
            fecharModalEdicao(); 
            return; 
        } 
        atribuicoes[nova] = listaNova; 
        salvarAtribuicoes(); 
        feedback("Atividade alterada!"); 
        fecharModalEdicao(); 
        renderizarListaServidoresAtribuicoes(); 
        if(servidorAtualmenteSelecionado === serv) selecionarServidorAtribuicoes(serv); 
        if(typeof renderizarAtribuicoes === 'function') renderizarAtribuicoes(); 
        if(typeof atualizarEstatisticas === 'function') atualizarEstatisticas(); 
        if(typeof renderizarListaVisualizacao === 'function') renderizarListaVisualizacao(); 
        if(typeof atualizarListaFuncionariosPrincipal === 'function') atualizarListaFuncionariosPrincipal(); 
    } catch(e) {
        console.warn('Erro ao confirmar edição de atividade:', e.message);
        feedback("Erro ao editar atividade!");
    }
}

function abrirModalEdicaoVisualizacao(serv, ativ, idx) { 
    try {
        edicaoVisTemp = {servidor: serv, atividadeAntiga: ativ, cardIndex: idx}; 
        document.getElementById("modalVisServidorNome").value = serv; 
        document.getElementById("modalVisAtividadeAtual").value = ativ; 
        var sel = document.getElementById("modalVisNovaAtividade"); 
        var html = ''; 
        for(var i=0; i<atividades.length; i++) {
            if(atividades[i] !== ativ) html += `<option value="${atividades[i].replace(/"/g,'&quot;')}">${atividades[i]}</option>`;
        }
        sel.innerHTML = html; 
        document.getElementById("modalEdicaoVisualizacao").style.display = "block"; 
    } catch(e) {
        console.warn('Erro ao abrir modal de edição visualização:', e.message);
    }
}

function confirmarEdicaoAtividadeVisualizacao() { 
    try {
        var nova = document.getElementById("modalVisNovaAtividade").value; 
        if(!nova) { feedback("Selecione nova atividade!"); return; } 
        var serv = edicaoVisTemp.servidor;
        var antiga = edicaoVisTemp.atividadeAntiga; 
        var listaAntiga = atribuicoes[antiga] || []; 
        atribuicoes[antiga] = listaAntiga.filter(function(s) { return s !== serv; }); 
        if(atribuicoes[antiga].length === 0) delete atribuicoes[antiga]; 
        var listaNova = atribuicoes[nova] || []; 
        if(listaNova.indexOf(serv) === -1) {
            listaNova.push(serv); 
        } else { 
            feedback("Já possui esta atividade!"); 
            fecharModalEdicaoVisualizacao(); 
            return; 
        } 
        atribuicoes[nova] = listaNova; 
        salvarAtribuicoes(); 
        feedback("Atividade alterada!"); 
        fecharModalEdicaoVisualizacao(); 
        renderizarListaServidoresAtribuicoes(); 
        if(typeof renderizarAtribuicoes === 'function') renderizarAtribuicoes(); 
        if(typeof atualizarEstatisticas === 'function') atualizarEstatisticas(); 
        if(typeof renderizarListaVisualizacao === 'function') renderizarListaVisualizacao(); 
        if(typeof atualizarListaFuncionariosPrincipal === 'function') atualizarListaFuncionariosPrincipal(); 
    } catch(e) {
        console.warn('Erro ao confirmar edição de atividade visualização:', e.message);
        feedback("Erro ao editar atividade!");
    }
}

// ==================== FUNÇÕES DE NAVEGAÇÃO ====================
function configurarNavegacao() {
    try {
        var tabs = document.querySelectorAll('.tab-link');
        if(!tabs || tabs.length === 0) {
            setTimeout(configurarNavegacao, 100);
            return;
        }
        
        var paginas = {
            'principal': 'index.html',
            'servidores': 'servidores.html',
            'atividades': 'atividades.html',
            'atribuicoes': 'atribuicoes.html',
            'visualizar': 'visualizar.html',
            'estatistica': 'estatistica.html'
        };

        for(var i = 0; i < tabs.length; i++) {
            tabs[i].onclick = function(e) {
                try {
                    e.preventDefault();
                    var id = this.getAttribute('data-tab');
                    if(paginas[id]) {
                        window.location.href = paginas[id];
                    } else {
                        var texto = this.textContent.trim();
                        if (texto.indexOf('Adicionar') !== -1) window.location.href = 'atividades.html';
                        else if (texto.indexOf('Atribuir') !== -1) window.location.href = 'atribuicoes.html';
                        else if (texto.indexOf('Servidores') !== -1) window.location.href = 'servidores.html';
                        else if (texto.indexOf('Principal') !== -1) window.location.href = 'index.html';
                        else if (texto.indexOf('Distribuição') !== -1) window.location.href = 'visualizar.html';
                        else if (texto.indexOf('Estatística') !== -1) window.location.href = 'estatistica.html';
                    }
                } catch(err) {
                    console.warn('Erro ao navegar:', err.message);
                }
            };
        }
    } catch(e) {
        console.warn('Erro ao configurar navegação:', e.message);
    }
}

// ==================== FUNÇÃO PARA ABRIR MODAL ESTATÍSTICA ====================
function abrirModalEstatistica(ano) {
    try {
        anoEstatisticaSelecionado = ano;
        var tituloElement = document.getElementById("anoEstatisticaTitulo");
        if (tituloElement) tituloElement.innerText = ano;
        
        var container = document.getElementById("listaAtividadesEstatistica");
        if (!container) {
            console.warn('Container listaAtividadesEstatistica não encontrado');
            return;
        }
        
        var html = '';
        html += '<div class="tabela-estatistica-container">';
        html += '<table class="tabela-estatistica">';
        html += '<thead><tr>';
        html += '<th style="text-align:left; min-width:180px;">Atividade</th>';
        html += '<th>Jan</th><th>Fev</th><th>Mar</th><th>Abr</th><th>Mai</th><th>Jun</th>';
        html += '<th>Jul</th><th>Ago</th><th>Set</th><th>Out</th><th>Nov</th><th>Dez</th>';
        html += '<th style="background:var(--destaque); color:var(--azul-marinho);">TOTAL</th>';
        html += '</tr></thead><tbody>';
        
        var meses = ["Janeiro","Fevereiro","Marco","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
        
        for(var i = 0; i < atividades.length; i++) {
            var ativ = atividades[i];
            var dadosAtiv = getDadosAtividadeAno(ano, ativ);
            
            html += '<tr>';
            html += `<td style="text-align:left; font-weight:500; color:var(--azul-marinho);">${ativ}</td>`;
            
            for(var j = 0; j < meses.length; j++) {
                var valor = dadosAtiv[meses[j]] || 0;
                html += `<td><input type="number" class="input-mes-estatistica" data-atividade="${ativ}" data-mes="${meses[j]}" value="${valor}" min="0" style="width:55px; padding:4px 2px; text-align:center; border:1px solid var(--cinza-borda); border-radius:6px; font-size:0.75rem;"></td>`;
            }
            
            var total = dadosAtiv["Total"] || 0;
            html += `<td style="text-align:center; font-weight:700; color:var(--azul-institucional); background:var(--cinza-suave);">${total}</td>`;
            html += '</tr>';
        }
        
        html += '</tbody></table>';
        html += '</div>';
        
        html += '<div style="margin-top:12px; text-align:right; font-size:0.8rem; color:#888;">';
        html += '💡 Os totais são calculados automaticamente ao salvar.';
        html += '</div>';
        
        container.innerHTML = html;
        
        var inputs = document.querySelectorAll('.input-mes-estatistica');
        for(var i = 0; i < inputs.length; i++) {
            inputs[i].addEventListener('input', function() {
                recalcularTotalLinha(this);
            });
        }
        
        var modal = document.getElementById("modalEstatistica");
        if (modal) modal.style.display = "block";
        
    } catch(e) {
        console.warn('Erro ao abrir modal estatística:', e.message);
        feedback("Erro ao abrir modal!");
    }
}

function salvarDadosEstatisticaModal() {
    try {
        var inputs = document.querySelectorAll('.input-mes-estatistica');
        var meses = ["Janeiro","Fevereiro","Marco","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
        var ano = anoEstatisticaSelecionado;
        
        if (!ano) {
            feedback("Selecione um ano primeiro!");
            return;
        }
        
        for(var i = 0; i < inputs.length; i++) {
            var inp = inputs[i];
            var atividade = inp.getAttribute('data-atividade');
            var mes = inp.getAttribute('data-mes');
            var valor = parseInt(inp.value) || 0;
            
            var dadosAtiv = getDadosAtividadeAno(ano, atividade);
            dadosAtiv[mes] = valor;
        }
        
        for(var i = 0; i < atividades.length; i++) {
            var ativ = atividades[i];
            var dadosAtiv = getDadosAtividadeAno(ano, ativ);
            calcularTotalAtividade(dadosAtiv);
        }
        
        salvarDadosEstatisticos();
        feedback("Dados salvos com sucesso!");
        fecharModalEstatistica();
        
        if(typeof atualizarEstatisticas === 'function') {
            atualizarEstatisticas();
        }
        
    } catch(e) {
        console.warn('Erro ao salvar dados estatísticos:', e.message);
        feedback("Erro ao salvar dados!");
    }
}

// ============================================================
// FUNÇÃO: ABRIR MODAL DE ANÁLISE POR ATIVIDADE (CORRIGIDA)
// ============================================================
function abrirModalAnaliseAtividade(ano) {
    try {
        // Verificar se o modal existe
        var modalExistente = document.getElementById("modalAnaliseAtividade");
        if (!modalExistente) {
            criarModalAnaliseAtividade();
        }
        
        var tituloElement = document.getElementById("modalAnaliseTitulo");
        var container = document.getElementById("listaAnaliseAtividades");
        
        if (tituloElement) {
            tituloElement.innerText = "📊 Análise Detalhada por Atividade - " + ano;
        }
        
        if (!container) {
            console.warn('Container listaAnaliseAtividades não encontrado');
            return;
        }
        
        var html = '';
        var totalSeate = 0;
        var totalNahora = 0;
        
        // ============================================================
        // PASSO 1: Verificar se é 2026 (buscar do localStorage)
        // ============================================================
        if (ano === "2026") {
            var seateTotais = {};
            var nahoraTotais = {};
            var temRegistros = false;
            
            for (var i = 0; i < servidores.length; i++) {
                var nome = servidores[i];
                var lotacao = getLotacaoServidor(nome);
                var chave = "seate_v5_" + nome;
                var registros = localStorage.getItem(chave);
                
                if (registros) {
                    try {
                        var dados = JSON.parse(registros);
                        for (var data in dados) {
                            if (data.startsWith("2026-") && dados[data]?.atividades) {
                                temRegistros = true;
                                var atividadesDia = dados[data].atividades;
                                for (var ativ in atividadesDia) {
                                    var valor = atividadesDia[ativ] || 0;
                                    if (lotacao === "SEATE") {
                                        seateTotais[ativ] = (seateTotais[ativ] || 0) + valor;
                                    } else if (lotacao === "NAHORA") {
                                        nahoraTotais[ativ] = (nahoraTotais[ativ] || 0) + valor;
                                    }
                                }
                            }
                        }
                    } catch(e) {}
                }
            }
            
            // Se não houver registros para 2026
            if (!temRegistros) {
                container.innerHTML = '<p style="text-align:center; padding:20px; color:#888;">Nenhum registro encontrado para 2026</p>';
                document.getElementById("modalAnaliseAtividade").style.display = "block";
                return;
            }
            
            // Calcular totais
            for (var ativ in seateTotais) {
                totalSeate += seateTotais[ativ];
            }
            for (var ativ in nahoraTotais) {
                totalNahora += nahoraTotais[ativ];
            }
            
            // Montar lista de atividades
            var todasAtividades = {};
            for (var ativ in seateTotais) {
                todasAtividades[ativ] = { seate: seateTotais[ativ], nahora: nahoraTotais[ativ] || 0 };
            }
            for (var ativ in nahoraTotais) {
                if (todasAtividades[ativ]) {
                    todasAtividades[ativ].nahora = nahoraTotais[ativ];
                } else {
                    todasAtividades[ativ] = { seate: 0, nahora: nahoraTotais[ativ] };
                }
            }
            
            var items = [];
            for (var ativ in todasAtividades) {
                var total = todasAtividades[ativ].seate + todasAtividades[ativ].nahora;
                if (total > 0) {
                    items.push({ nome: ativ, seate: todasAtividades[ativ].seate, nahora: todasAtividades[ativ].nahora, total: total });
                }
            }
            items.sort(function(a, b) { return b.total - a.total; });
            
            if (items.length === 0) {
                container.innerHTML = '<p style="text-align:center; padding:20px; color:#888;">Nenhum registro encontrado para 2026</p>';
                document.getElementById("modalAnaliseAtividade").style.display = "block";
                return;
            }
            
            // Gerar HTML para 2026
            html += '<div class="titulo-secao">📍 ATIVIDADES - 2026</div>';
            html += '<div class="tabela-estatistica-container">';
            html += '<table class="tabela-estatistica">';
            html += '<thead><tr>';
            html += '<th style="text-align:left; min-width:200px;">Atividade</th>';
            html += '<th style="text-align:center; background:#0F2D52; color:#fff;">SEATE</th>';
            html += '<th style="text-align:center; background:#B30000; color:#fff;">NAHORA</th>';
            html += '<th style="text-align:center; background:var(--destaque); color:var(--azul-marinho);">TOTAL</th>';
            html += '</tr></thead><tbody>';
            
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                html += '<tr>';
                html += '<td style="text-align:left; font-weight:500; color:var(--azul-marinho);">' + item.nome + '</td>';
                html += '<td style="text-align:center; font-weight:600;">' + item.seate.toLocaleString() + '</td>';
                html += '<td style="text-align:center; font-weight:600;">' + item.nahora.toLocaleString() + '</td>';
                html += '<td style="text-align:center; font-weight:700; background:var(--cinza-suave);">' + item.total.toLocaleString() + '</td>';
                html += '</tr>';
            }
            
            html += '<tr style="font-weight:700; background:var(--cinza-suave);">';
            html += '<td style="text-align:left; color:var(--azul-marinho);">TOTAL GERAL</td>';
            html += '<td style="text-align:center; background:#0F2D52; color:#fff;">' + totalSeate.toLocaleString() + '</td>';
            html += '<td style="text-align:center; background:#B30000; color:#fff;">' + totalNahora.toLocaleString() + '</td>';
            html += '<td style="text-align:center; background:var(--destaque); color:var(--azul-marinho);">' + (totalSeate + totalNahora).toLocaleString() + '</td>';
            html += '</tr>';
            html += '</tbody></table></div>';
            
            container.innerHTML = html;
            document.getElementById("modalAnaliseAtividade").style.display = "block";
            return;
        }
        
        // ============================================================
        // PASSO 2: Anos 2022, 2023, 2024, 2025 - USAR DADOS FIXOS
        // ============================================================
        var dadosPre = window.dadosPreenchidos ? window.dadosPreenchidos[ano] : null;
        
        if (!dadosPre) {
            container.innerHTML = '<p style="text-align:center; padding:20px; color:#888;">Dados não disponíveis para este ano.</p>';
            document.getElementById("modalAnaliseAtividade").style.display = "block";
            return;
        }
        
        var seateData = dadosPre["SEATE"] || {};
        var nahoraData = dadosPre["NAHORA"] || {};
        
        var todasAtividades = {};
        for (var ativ in seateData) {
            var valor = seateData[ativ];
            if (Array.isArray(valor)) {
                valor = valor.reduce(function(a, b) { return a + b; }, 0);
            }
            todasAtividades[ativ] = { seate: valor, nahora: 0 };
            totalSeate += valor;
        }
        for (var ativ in nahoraData) {
            var valor = nahoraData[ativ];
            if (Array.isArray(valor)) {
                valor = valor.reduce(function(a, b) { return a + b; }, 0);
            }
            if (todasAtividades[ativ]) {
                todasAtividades[ativ].nahora = valor;
            } else {
                todasAtividades[ativ] = { seate: 0, nahora: valor };
            }
            totalNahora += valor;
        }
        
        var items = [];
        for (var ativ in todasAtividades) {
            var total = todasAtividades[ativ].seate + todasAtividades[ativ].nahora;
            if (total > 0) {
                items.push({ nome: ativ, seate: todasAtividades[ativ].seate, nahora: todasAtividades[ativ].nahora, total: total });
            }
        }
        items.sort(function(a, b) { return b.total - a.total; });
        
        if (items.length === 0) {
            container.innerHTML = '<p style="text-align:center; padding:20px; color:#888;">Nenhum dado disponível para ' + ano + '</p>';
            document.getElementById("modalAnaliseAtividade").style.display = "block";
            return;
        }
        
        // Gerar HTML para anos fixos
        html += '<div class="titulo-secao">📍 ATIVIDADES - ' + ano + '</div>';
        html += '<div class="tabela-estatistica-container">';
        html += '<table class="tabela-estatistica">';
        html += '<thead><tr>';
        html += '<th style="text-align:left; min-width:200px;">Atividade</th>';
        html += '<th style="text-align:center; background:#0F2D52; color:#fff;">SEATE</th>';
        html += '<th style="text-align:center; background:#B30000; color:#fff;">NAHORA</th>';
        html += '<th style="text-align:center; background:var(--destaque); color:var(--azul-marinho);">TOTAL</th>';
        html += '</tr></thead><tbody>';
        
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            html += '<tr>';
            html += '<td style="text-align:left; font-weight:500; color:var(--azul-marinho);">' + item.nome + '</td>';
            html += '<td style="text-align:center; font-weight:600;">' + item.seate.toLocaleString() + '</td>';
            html += '<td style="text-align:center; font-weight:600;">' + item.nahora.toLocaleString() + '</td>';
            html += '<td style="text-align:center; font-weight:700; background:var(--cinza-suave);">' + item.total.toLocaleString() + '</td>';
            html += '</tr>';
        }
        
        html += '<tr style="font-weight:700; background:var(--cinza-suave);">';
        html += '<td style="text-align:left; color:var(--azul-marinho);">TOTAL GERAL</td>';
        html += '<td style="text-align:center; background:#0F2D52; color:#fff;">' + totalSeate.toLocaleString() + '</td>';
        html += '<td style="text-align:center; background:#B30000; color:#fff;">' + totalNahora.toLocaleString() + '</td>';
        html += '<td style="text-align:center; background:var(--destaque); color:var(--azul-marinho);">' + (totalSeate + totalNahora).toLocaleString() + '</td>';
        html += '</tr>';
        html += '</tbody></table></div>';
        
        container.innerHTML = html;
        document.getElementById("modalAnaliseAtividade").style.display = "block";
        
    } catch(e) {
        console.warn('Erro ao abrir modal de análise:', e.message);
        feedback("Erro ao abrir análise detalhada!");
    }
}

// ============================================================
// CRIAR MODAL DE ANÁLISE POR ATIVIDADE
// ============================================================
function criarModalAnaliseAtividade() {
    if (document.getElementById("modalAnaliseAtividade")) {
        return;
    }
    
    var modalHTML = `
    <div id="modalAnaliseAtividade" class="modal-estatistica">
        <div class="modal-estatistica-content">
            <div class="modal-estatistica-header">
                <h3 id="modalAnaliseTitulo">📊 Análise Detalhada por Atividade</h3>
                <span class="modal-close" onclick="fecharModalAnaliseAtividade()">&times;</span>
            </div>
            <div class="modal-estatistica-body">
                <div id="listaAnaliseAtividades"></div>
                <div style="margin-top:12px; text-align:right; font-size:0.75rem; color:#888;">
                    💡 Clique em "Fechar" para voltar
                </div>
            </div>
            <div class="modal-estatistica-footer">
                <button class="btn btn-neutral" onclick="fecharModalAnaliseAtividade()">Fechar</button>
            </div>
        </div>
    </div>
    `;
    
    var div = document.createElement('div');
    div.innerHTML = modalHTML;
    document.body.appendChild(div.firstElementChild);
}

// ============================================================
// FECHAR MODAL DE ANÁLISE
// ============================================================
function fecharModalAnaliseAtividade() {
    var modal = document.getElementById("modalAnaliseAtividade");
    if (modal) {
        modal.style.display = "none";
    }
}

document.addEventListener('click', function(event) {
    var modal = document.getElementById("modalAnaliseAtividade");
    if (modal && event.target === modal) {
        fecharModalAnaliseAtividade();
    }
});

// ==================== INICIALIZAÇÃO ====================
initSupabase();

setTimeout(function() {
    if (!usarSupabase) {
        console.log('🔄 Segunda tentativa de conectar ao Supabase...');
        initSupabase();
    }
}, 1000);

setTimeout(function() {
    if (!usarSupabase) {
        console.log('🔄 Terceira tentativa de conectar ao Supabase...');
        initSupabase();
    }
}, 3000);

console.log('📋 common.js carregado com sucesso!');
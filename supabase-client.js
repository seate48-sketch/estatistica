// supabase-client.js - Cliente e operações de banco para o sistema SEATE

const SUPABASE_URL  = 'https://upvgctltnmaidqwvynve.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVwdmdjdGx0bm1haWRxd3Z5bnZlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE1Mzc4MTQsImV4cCI6MjA5NzExMzgxNH0.4culK5fvitHJPAFfVIN_B7j6ZTqVForYuhQFPqDDm-';

// ============================================================
// CORREÇÃO: Verificação de disponibilidade do Supabase
// ============================================================
let db = null;
let supabaseDisponivel = false;

try {
    if (typeof window.supabase !== 'undefined' && window.supabase.createClient) {
        db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        supabaseDisponivel = true;
        console.log('✅ Supabase cliente inicializado');
    } else {
        console.warn('⚠️ Supabase não disponível. Usando localStorage.');
        supabaseDisponivel = false;
        // Exportar funções mock para não quebrar o sistema
        db = {
            from: function() { 
                return { 
                    select: function() { 
                        return { 
                            order: function() { 
                                return { data: null, error: new Error('Supabase indisponível') } 
                            } 
                        } 
                    },
                    delete: function() {
                        return {
                            eq: function() {
                                return {
                                    then: function(callback) { callback({ error: new Error('Supabase indisponível') }); return this; }
                                }
                            }
                        }
                    },
                    insert: function() {
                        return {
                            select: function() {
                                return {
                                    single: function() {
                                        return {
                                            then: function(callback) { callback({ data: null, error: new Error('Supabase indisponível') }); return this; }
                                        }
                                    }
                                }
                            }
                        }
                    },
                    upsert: function() {
                        return {
                            select: function() {
                                return {
                                    single: function() {
                                        return {
                                            then: function(callback) { callback({ data: null, error: new Error('Supabase indisponível') }); return this; }
                                        }
                                    }
                                }
                            }
                        }
                    }
                } 
            }
        };
    }
} catch(e) {
    console.warn('⚠️ Erro ao inicializar Supabase:', e.message);
    supabaseDisponivel = false;
}
// ============================================================
// FIM DA CORREÇÃO
// ============================================================

// Cache local de IDs (evita buscas repetidas ao banco)
const _cache = {
    servidores: {}, // nome → { id, lotacao, bloqueado }
    atividades: {}, // nome → id
    configId: null  // UUID da linha de configuração
};

// =====================================================
// SERVIDORES
// =====================================================

async function dbCarregarServidores() {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Retornando dados vazios.');
        return { servidores: [], lotacoes: [], bloqueios: {} };
    }
    
    try {
        const { data, error } = await db.from('servidores').select('*').order('nome');
        if (error) { console.error('dbCarregarServidores:', error); return { servidores: [], lotacoes: [], bloqueios: {} }; }

        _cache.servidores = {};
        data.forEach(s => { _cache.servidores[s.nome] = { id: s.id, lotacao: s.lotacao, bloqueado: s.bloqueado }; });

        return {
            servidores: data.map(s => s.nome),
            lotacoes:   data.map(s => s.lotacao),
            bloqueios:  data.reduce((acc, s) => { acc[s.nome] = s.bloqueado; return acc; }, {})
        };
    } catch(e) {
        console.error('❌ Erro em dbCarregarServidores:', e.message);
        return { servidores: [], lotacoes: [], bloqueios: {} };
    }
}

async function dbSalvarServidores(arrServidores, arrLotacoes, objBloqueios) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando apenas no localStorage.');
        return;
    }
    
    try {
        const { data: dbData, error } = await db.from('servidores').select('id, nome, lotacao, bloqueado');
        if (error) { console.error('dbSalvarServidores fetch:', error); return; }

        const dbMap  = {};
        dbData.forEach(s => { dbMap[s.nome] = s; });

        const memSet  = new Set(arrServidores);
        const toAdd   = arrServidores.filter(n => !dbMap[n]);
        const toDel   = dbData.filter(s => !memSet.has(s.nome));
        const ops     = [];

        // Heurística de renomeação: exatamente 1 add + 1 delete = rename
        if (toAdd.length === 1 && toDel.length === 1) {
            const old     = toDel[0];
            const newNome = toAdd[0];
            const idx     = arrServidores.indexOf(newNome);
            const lotacao  = arrLotacoes[idx]   || 'SEATE';
            const bloqueado = objBloqueios[newNome] || false;
            ops.push(
                db.from('servidores').update({ nome: newNome, lotacao, bloqueado }).eq('id', old.id)
                  .then(() => {
                      _cache.servidores[newNome] = { id: old.id, lotacao, bloqueado };
                      delete _cache.servidores[old.nome];
                  })
            );
        } else {
            for (const nome of toAdd) {
                const idx     = arrServidores.indexOf(nome);
                const lotacao  = arrLotacoes[idx]  || 'SEATE';
                const bloqueado = objBloqueios[nome] || false;
                ops.push(
                    db.from('servidores').insert({ nome, lotacao, bloqueado }).select().single()
                      .then(({ data: d }) => { if (d) _cache.servidores[nome] = { id: d.id, lotacao, bloqueado }; })
                );
            }
            for (const s of toDel) {
                ops.push(db.from('servidores').delete().eq('id', s.id)
                  .then(() => { delete _cache.servidores[s.nome]; }));
            }
        }

        // Atualiza registros existentes que mudaram
        for (const nome of arrServidores) {
            if (dbMap[nome]) {
                const idx      = arrServidores.indexOf(nome);
                const lotacao   = arrLotacoes[idx]   || 'SEATE';
                const bloqueado = objBloqueios[nome] || false;
                if (dbMap[nome].lotacao !== lotacao || dbMap[nome].bloqueado !== bloqueado) {
                    ops.push(db.from('servidores').update({ lotacao, bloqueado }).eq('id', dbMap[nome].id));
                }
                _cache.servidores[nome] = { id: dbMap[nome].id, lotacao, bloqueado };
            }
        }

        if (ops.length > 0) await Promise.all(ops);
    } catch(e) {
        console.error('❌ Erro em dbSalvarServidores:', e.message);
    }
}

async function dbSalvarBloqueios(objBloqueios) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando bloqueios apenas no localStorage.');
        return;
    }
    
    try {
        const ops = [];
        for (const [nome, bloqueado] of Object.entries(objBloqueios)) {
            const serv = _cache.servidores[nome];
            if (serv && serv.bloqueado !== !!bloqueado) {
                serv.bloqueado = !!bloqueado;
                ops.push(db.from('servidores').update({ bloqueado: !!bloqueado }).eq('id', serv.id));
            }
        }
        if (ops.length > 0) await Promise.all(ops);
    } catch(e) {
        console.error('❌ Erro em dbSalvarBloqueios:', e.message);
    }
}

async function dbCarregarBloqueioServidor(nome) {
    if (!supabaseDisponivel || !db) return false;
    
    try {
        const { data, error } = await db.from('servidores').select('bloqueado').eq('nome', nome).maybeSingle();
        if (error || !data) return false;
        return data.bloqueado;
    } catch(e) {
        console.error('❌ Erro em dbCarregarBloqueioServidor:', e.message);
        return false;
    }
}

// =====================================================
// ATIVIDADES
// =====================================================

async function dbCarregarAtividades() {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Retornando dados vazios.');
        return [];
    }
    
    try {
        const { data, error } = await db.from('atividades').select('*').order('nome');
        if (error) { console.error('dbCarregarAtividades:', error); return []; }

        _cache.atividades = {};
        data.forEach(a => { _cache.atividades[a.nome] = a.id; });
        return data.map(a => a.nome);
    } catch(e) {
        console.error('❌ Erro em dbCarregarAtividades:', e.message);
        return [];
    }
}

async function dbSalvarAtividades(arrAtividades) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando atividades apenas no localStorage.');
        return;
    }
    
    try {
        const { data: dbData, error } = await db.from('atividades').select('id, nome');
        if (error) { console.error('dbSalvarAtividades:', error); return; }

        const dbMap = {};
        dbData.forEach(a => { dbMap[a.nome] = a.id; });

        const memSet = new Set(arrAtividades);
        const toAdd  = arrAtividades.filter(n => !dbMap[n]);
        const toDel  = dbData.filter(a => !memSet.has(a.nome));
        const ops    = [];

        // Heurística de renomeação
        if (toAdd.length === 1 && toDel.length === 1) {
            const old     = toDel[0];
            const newNome = toAdd[0];
            ops.push(
                db.from('atividades').update({ nome: newNome }).eq('id', old.id)
                  .then(() => { _cache.atividades[newNome] = old.id; delete _cache.atividades[old.nome]; })
            );
        } else {
            for (const nome of toAdd) {
                ops.push(
                    db.from('atividades').insert({ nome }).select().single()
                      .then(({ data: d }) => { if (d) _cache.atividades[nome] = d.id; })
                );
            }
            for (const a of toDel) {
                ops.push(db.from('atividades').delete().eq('id', a.id)
                  .then(() => { delete _cache.atividades[a.nome]; }));
            }
        }

        for (const nome of arrAtividades) {
            if (dbMap[nome]) _cache.atividades[nome] = dbMap[nome];
        }

        if (ops.length > 0) await Promise.all(ops);
    } catch(e) {
        console.error('❌ Erro em dbSalvarAtividades:', e.message);
    }
}

// =====================================================
// ATRIBUIÇÕES
// =====================================================

async function dbCarregarAtribuicoes() {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Retornando dados vazios.');
        return {};
    }
    
    try {
        const { data, error } = await db
            .from('atribuicoes')
            .select('servidor:servidores(nome), atividade:atividades(nome)');
        if (error) { console.error('dbCarregarAtribuicoes:', error); return {}; }

        const result = {};
        data.forEach(row => {
            const ativNome = row.atividade?.nome;
            const servNome = row.servidor?.nome;
            if (ativNome && servNome) {
                if (!result[ativNome]) result[ativNome] = [];
                result[ativNome].push(servNome);
            }
        });
        return result;
    } catch(e) {
        console.error('❌ Erro em dbCarregarAtribuicoes:', e.message);
        return {};
    }
}

async function dbSalvarAtribuicoes(objAtribuicoes) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando atribuições apenas no localStorage.');
        return;
    }
    
    try {
        const desired = [];
        for (const [ativNome, servNames] of Object.entries(objAtribuicoes)) {
            const atividadeId = _cache.atividades[ativNome];
            if (!atividadeId) continue;
            for (const servNome of servNames) {
                const serv = _cache.servidores[servNome];
                if (!serv) continue;
                desired.push({ servidor_id: serv.id, atividade_id: atividadeId });
            }
        }

        // ============================================================
        // CORREÇÃO: Verificar existência antes de deletar
        // ============================================================
        const { data: existing, error: checkError } = await db.from('atribuicoes').select('id').limit(1);
        if (checkError) { console.error('dbSalvarAtribuicoes check:', checkError); return; }
        
        if (existing && existing.length > 0) {
            const { error: deleteError } = await db.from('atribuicoes').delete().neq('id', '00000000-0000-0000-0000-000000000000');
            if (deleteError) { console.error('dbSalvarAtribuicoes delete:', deleteError); return; }
        }
        // ============================================================
        // FIM DA CORREÇÃO
        // ============================================================
        
        if (desired.length > 0) {
            const { error } = await db.from('atribuicoes').insert(desired);
            if (error) console.error('dbSalvarAtribuicoes insert:', error);
        }
    } catch(e) {
        console.error('❌ Erro em dbSalvarAtribuicoes:', e.message);
    }
}

async function dbCarregarAtividadesServidor(nomeServidor) {
    if (!supabaseDisponivel || !db) return [];
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return [];

        const { data, error } = await db
            .from('atribuicoes')
            .select('atividade:atividades(nome)')
            .eq('servidor_id', serv.id);
        if (error) return [];
        return data.map(r => r.atividade?.nome).filter(Boolean);
    } catch(e) {
        console.error('❌ Erro em dbCarregarAtividadesServidor:', e.message);
        return [];
    }
}

// =====================================================
// REGISTROS DIÁRIOS
// =====================================================

async function dbCarregarRegistros(nomeServidor) {
    if (!supabaseDisponivel || !db) return {};
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return {};

        const { data, error } = await db
            .from('registros')
            .select('data, atividades, ausencia')
            .eq('servidor_id', serv.id);
        if (error) { console.error('dbCarregarRegistros:', error); return {}; }

        const result = {};
        data.forEach(r => {
            result[r.data] = { atividades: r.atividades || {}, ausencia: r.ausencia || '' };
        });
        return result;
    } catch(e) {
        console.error('❌ Erro em dbCarregarRegistros:', e.message);
        return {};
    }
}

async function dbSalvarRegistroDia(nomeServidor, data, objAtividades, ausencia) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando registro apenas no localStorage.');
        return;
    }
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) { console.error('Cache vazio para:', nomeServidor); return; }

        const { error } = await db.from('registros').upsert({
            servidor_id: serv.id,
            data,
            atividades:  objAtividades || {},
            ausencia:    ausencia || null
        }, { onConflict: 'servidor_id,data' });
        if (error) console.error('dbSalvarRegistroDia:', error);
    } catch(e) {
        console.error('❌ Erro em dbSalvarRegistroDia:', e.message);
    }
}

async function dbExcluirRegistroDia(nomeServidor, data) {
    if (!supabaseDisponivel || !db) return;
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return;

        const { error } = await db.from('registros')
            .delete()
            .eq('servidor_id', serv.id)
            .eq('data', data);
        if (error) console.error('dbExcluirRegistroDia:', error);
    } catch(e) {
        console.error('❌ Erro em dbExcluirRegistroDia:', e.message);
    }
}

// =====================================================
// CONFIGURAÇÃO
// =====================================================

async function dbCarregarConfiguracao() {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Usando configuração padrão.');
        const now = new Date();
        return { mes: now.getMonth(), ano: now.getFullYear(), suspenso: false };
    }
    
    try {
        const { data, error } = await db.from('configuracao').select('*').limit(1).maybeSingle();
        if (error) console.error('dbCarregarConfiguracao:', error);

        if (data) { _cache.configId = data.id; return data; }

        const now = new Date();
        const { data: nova, error: e2 } = await db.from('configuracao')
            .insert({ mes: now.getMonth(), ano: now.getFullYear(), suspenso: false })
            .select().single();
        if (e2) { console.error('dbCarregarConfiguracao insert:', e2); return { mes: now.getMonth(), ano: now.getFullYear(), suspenso: false }; }
        _cache.configId = nova.id;
        return nova;
    } catch(e) {
        console.error('❌ Erro em dbCarregarConfiguracao:', e.message);
        const now = new Date();
        return { mes: now.getMonth(), ano: now.getFullYear(), suspenso: false };
    }
}

async function dbSalvarConfiguracao(mes, ano) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando configuração apenas no localStorage.');
        return;
    }
    
    try {
        if (!_cache.configId) await dbCarregarConfiguracao();
        const { error } = await db.from('configuracao').update({ mes, ano }).eq('id', _cache.configId);
        if (error) console.error('dbSalvarConfiguracao:', error);
    } catch(e) {
        console.error('❌ Erro em dbSalvarConfiguracao:', e.message);
    }
}

async function dbCarregarSuspenso() {
    if (!supabaseDisponivel || !db) return false;
    
    try {
        const { data, error } = await db.from('configuracao').select('suspenso').limit(1).maybeSingle();
        if (error || !data) return false;
        return data.suspenso;
    } catch(e) {
        console.error('❌ Erro em dbCarregarSuspenso:', e.message);
        return false;
    }
}

async function dbToggleSuspenso(suspenso) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando suspenso apenas no localStorage.');
        return;
    }
    
    try {
        if (!_cache.configId) await dbCarregarConfiguracao();
        const { error } = await db.from('configuracao').update({ suspenso }).eq('id', _cache.configId);
        if (error) console.error('dbToggleSuspenso:', error);
    } catch(e) {
        console.error('❌ Erro em dbToggleSuspenso:', e.message);
    }
}

// =====================================================
// COMUNICADOS
// =====================================================

async function dbCarregarComunicados() {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Retornando lista vazia.');
        return [];
    }
    
    try {
        const { data, error } = await db.from('comunicados').select('conteudo').order('ordem');
        if (error) { console.error('dbCarregarComunicados:', error); return []; }
        return data.map(c => c.conteudo);
    } catch(e) {
        console.error('❌ Erro em dbCarregarComunicados:', e.message);
        return [];
    }
}

async function dbSalvarComunicados(listaComunicados) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando comunicados apenas no localStorage.');
        return;
    }
    
    try {
        await db.from('comunicados').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        const toInsert = listaComunicados.slice(0, 3).map((conteudo, i) => ({ conteudo, ordem: i }));
        if (toInsert.length > 0) {
            const { error } = await db.from('comunicados').insert(toInsert);
            if (error) console.error('dbSalvarComunicados insert:', error);
        }
    } catch(e) {
        console.error('❌ Erro em dbSalvarComunicados:', e.message);
    }
}

// =====================================================
// MENSAGEM EMERGENTE
// =====================================================

async function dbCarregarMensagemEmergente() {
    if (!supabaseDisponivel || !db) return null;
    
    try {
        const { data, error } = await db
            .from('mensagem_emergente')
            .select('*')
            .order('criado_em', { ascending: false })
            .limit(1)
            .maybeSingle();
        if (error) { console.error('dbCarregarMensagemEmergente:', error); return null; }
        return data;
    } catch(e) {
        console.error('❌ Erro em dbCarregarMensagemEmergente:', e.message);
        return null;
    }
}

async function dbEnviarMensagemEmergente(conteudo) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando mensagem emergente apenas no localStorage.');
        return null;
    }
    
    try {
        await db.from('mensagem_emergente').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        const { data, error } = await db.from('mensagem_emergente').insert({ conteudo }).select().single();
        if (error) { console.error('dbEnviarMensagemEmergente:', error); return null; }
        return data;
    } catch(e) {
        console.error('❌ Erro em dbEnviarMensagemEmergente:', e.message);
        return null;
    }
}

async function dbServidorViuMensagemEmergente(mensagemId, nomeServidor) {
    if (!supabaseDisponivel || !db) return false;
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return false;
        const { data } = await db.from('mensagem_emergente_vistas')
            .select('id').eq('mensagem_id', mensagemId).eq('servidor_id', serv.id).maybeSingle();
        return !!data;
    } catch(e) {
        console.error('❌ Erro em dbServidorViuMensagemEmergente:', e.message);
        return false;
    }
}

async function dbMarcarMensagemEmergenteVista(mensagemId, nomeServidor) {
    if (!supabaseDisponivel || !db) return;
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return;
        await db.from('mensagem_emergente_vistas').upsert(
            { mensagem_id: mensagemId, servidor_id: serv.id },
            { onConflict: 'mensagem_id,servidor_id' }
        );
    } catch(e) {
        console.error('❌ Erro em dbMarcarMensagemEmergenteVista:', e.message);
    }
}

// =====================================================
// MENSAGENS INDIVIDUAIS
// =====================================================

async function dbCarregarMensagemIndividual(nomeServidor) {
    if (!supabaseDisponivel || !db) return null;
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return null;
        const { data, error } = await db.from('mensagens_individuais')
            .select('*').eq('servidor_id', serv.id).maybeSingle();
        if (error) { console.error('dbCarregarMensagemIndividual:', error); return null; }
        return data;
    } catch(e) {
        console.error('❌ Erro em dbCarregarMensagemIndividual:', e.message);
        return null;
    }
}

async function dbEnviarMensagemIndividual(nomeServidor, conteudo) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando mensagem individual apenas no localStorage.');
        return null;
    }
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) { console.error('Servidor não encontrado no cache:', nomeServidor); return null; }

        await db.from('mensagens_individuais').delete().eq('servidor_id', serv.id);
        const { data, error } = await db.from('mensagens_individuais')
            .insert({ servidor_id: serv.id, conteudo }).select().single();
        if (error) { console.error('dbEnviarMensagemIndividual:', error); return null; }
        return data;
    } catch(e) {
        console.error('❌ Erro em dbEnviarMensagemIndividual:', e.message);
        return null;
    }
}

async function dbServidorViuMensagemIndividual(mensagemId, nomeServidor) {
    if (!supabaseDisponivel || !db) return false;
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return false;
        const { data } = await db.from('mensagens_individuais_vistas')
            .select('id').eq('mensagem_id', mensagemId).eq('servidor_id', serv.id).maybeSingle();
        return !!data;
    } catch(e) {
        console.error('❌ Erro em dbServidorViuMensagemIndividual:', e.message);
        return false;
    }
}

async function dbMarcarMensagemIndividualVista(mensagemId, nomeServidor) {
    if (!supabaseDisponivel || !db) return;
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return;
        await db.from('mensagens_individuais_vistas').upsert(
            { mensagem_id: mensagemId, servidor_id: serv.id },
            { onConflict: 'mensagem_id,servidor_id' }
        );
    } catch(e) {
        console.error('❌ Erro em dbMarcarMensagemIndividualVista:', e.message);
    }
}

// =====================================================
// OBSERVAÇÕES DOS SERVIDORES
// =====================================================

async function dbCarregarObsServidor(nomeServidor, mes, ano) {
    if (!supabaseDisponivel || !db) return '';
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return '';
        const { data } = await db.from('obs_servidores')
            .select('observacao')
            .eq('servidor_id', serv.id).eq('mes', mes).eq('ano', ano)
            .maybeSingle();
        return data?.observacao || '';
    } catch(e) {
        console.error('❌ Erro em dbCarregarObsServidor:', e.message);
        return '';
    }
}

async function dbSalvarObsServidor(nomeServidor, mes, ano, observacao) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando observação apenas no localStorage.');
        return;
    }
    
    try {
        const serv = _cache.servidores[nomeServidor];
        if (!serv) return;
        const { error } = await db.from('obs_servidores').upsert(
            { servidor_id: serv.id, mes, ano, observacao: observacao || '' },
            { onConflict: 'servidor_id,mes,ano' }
        );
        if (error) console.error('dbSalvarObsServidor:', error);
    } catch(e) {
        console.error('❌ Erro em dbSalvarObsServidor:', e.message);
    }
}

// =====================================================
// LISTA DE VISUALIZAÇÃO
// =====================================================

async function dbCarregarListaVisualizacao() {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Retornando lista vazia.');
        return [];
    }
    
    try {
        const { data, error } = await db
            .from('lista_visualizacao')
            .select('servidor:servidores(nome)')
            .order('adicionado_em');
        if (error) { console.error('dbCarregarListaVisualizacao:', error); return []; }
        return data.map(r => r.servidor?.nome).filter(Boolean);
    } catch(e) {
        console.error('❌ Erro em dbCarregarListaVisualizacao:', e.message);
        return [];
    }
}

async function dbSalvarListaVisualizacao(lista) {
    if (!supabaseDisponivel || !db) {
        console.warn('⚠️ Supabase indisponível. Salvando lista de visualização apenas no localStorage.');
        return;
    }
    
    try {
        await db.from('lista_visualizacao').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        const toInsert = lista
            .map(nome => { const s = _cache.servidores[nome]; return s ? { servidor_id: s.id } : null; })
            .filter(Boolean);
        if (toInsert.length > 0) {
            const { error } = await db.from('lista_visualizacao').insert(toInsert);
            if (error) console.error('dbSalvarListaVisualizacao insert:', error);
        }
    } catch(e) {
        console.error('❌ Erro em dbSalvarListaVisualizacao:', e.message);
    }
}

// =====================================================
// CACHE DE PREENCHIMENTO (para o dashboard)
// =====================================================

async function dbCarregarPreenchimento(arrServidores, mesConfig, anoConfig) {
    if (!supabaseDisponivel || !db) return {};
    
    try {
        const mesStr = String(mesConfig + 1).padStart(2, '0');
        const fimDia = new Date(anoConfig, mesConfig + 1, 0).getDate();
        const inicio = `${anoConfig}-${mesStr}-01`;
        const fim    = `${anoConfig}-${mesStr}-${String(fimDia).padStart(2, '0')}`;

        const servIds = arrServidores.map(n => _cache.servidores[n]?.id).filter(Boolean);
        if (servIds.length === 0) return {};

        const { data } = await db.from('registros')
            .select('servidor_id')
            .in('servidor_id', servIds)
            .gte('data', inicio)
            .lte('data', fim);

        if (!data) return {};
        const preenchidos = new Set(data.map(r => r.servidor_id));
        const result = {};
        for (const nome of arrServidores) {
            const s = _cache.servidores[nome];
            if (s) result[nome] = preenchidos.has(s.id);
        }
        return result;
    } catch(e) {
        console.error('❌ Erro em dbCarregarPreenchimento:', e.message);
        return {};
    }
}
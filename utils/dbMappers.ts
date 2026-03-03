// ─────────────────────────────────────────────────────────────
// DB Mappers — conversão camelCase ↔ snake_case centralizada
// Elimina ~80 linhas de mapeamento repetitivo no DataContext
// ─────────────────────────────────────────────────────────────

import { Proposal, Agreement, Alert, AlertStatus, Municipality } from '../types';

// ── PROPOSALS ────────────────────────────────────────────────

export const fromDBProposal = (db: any): Proposal => ({
    id: db.id,
    municipalityId: db.municipality_id,
    proposalNumber: db.proposal_number,
    objeto: db.objeto,
    ministerioSecretaria: db.ministerio_secretaria,
    programa: db.programa,
    esfera: db.esfera,
    sistema: db.sistema,
    tipo: db.tipo,
    status: db.status,
    valorTotal: db.valor_total,
    valorConcedente: db.valor_concedente,
    contrapartida: db.contrapartida,
    parlamentar: db.parlamentar,
    notasTecnicasASSP: db.notas_tecnicas_assp,
    documentosUrl: db.documentos_url,
    dataCadastro: db.data_cadastro,
    responsavelUserId: db.responsavel_user_id,
    observacoes: db.observacoes,
    createdAt: db.created_at || db.createdAt,
    vinculoOrcamentario: db.vinculo_orcamentario,
    origemRecurso: db.origem_recurso,
    contratoNumero: db.contrato_numero,
    dataClausulaSuspensiva: db.data_clausula_suspensiva,
    portaria: db.portaria,
});

export const toDBProposal = (p: Proposal) => ({
    id: p.id,
    municipality_id: p.municipalityId,
    proposal_number: p.proposalNumber,
    objeto: p.objeto,
    ministerio_secretaria: p.ministerioSecretaria,
    programa: p.programa,
    esfera: p.esfera,
    sistema: p.sistema,
    tipo: p.tipo,
    status: p.status,
    valor_total: p.valorTotal,
    valor_concedente: p.valorConcedente,
    contrapartida: p.contrapartida,
    parlamentar: p.parlamentar,
    notas_tecnicas_assp: p.notasTecnicasASSP,
    documentos_url: p.documentosUrl,
    data_cadastro: p.dataCadastro,
    responsavel_user_id: p.responsavelUserId,
    observacoes: p.observacoes,
    vinculo_orcamentario: p.vinculoOrcamentario,
    origem_recurso: p.origemRecurso,
    data_clausula_suspensiva: p.dataClausulaSuspensiva,
    portaria: p.portaria,
});

/** Versão reduzida para batch import (apenas campos essenciais) */
export const toDBProposalBatch = (p: Proposal) => ({
    municipality_id: p.municipalityId,
    proposal_number: p.proposalNumber,
    objeto: p.objeto,
    ministerio_secretaria: p.ministerioSecretaria,
    valor_total: p.valorTotal,
    sistema: p.sistema,
    status: p.status,
    esfera: p.esfera,
});

// ── AGREEMENTS ───────────────────────────────────────────────

export const fromDBAgreement = (db: any): Agreement => ({
    id: db.id,
    municipalityId: db.municipality_id,
    agreementNumber: db.agreement_number || db.numero_convenio,
    objeto: db.objeto,
    ministerioSecretaria: db.ministerio_secretaria,
    programa: db.programa,
    esfera: db.esfera,
    sistema: db.sistema,
    tipo: db.tipo,
    status: db.status,
    valorTotal: db.valor_total,
    valorConcedente: db.valor_concedente,
    contrapartida: db.contrapartida,
    parlamentar: db.parlamentar,
    notasTecnicasASSP: db.notas_tecnicas_assp,
    documentosUrl: db.documentos_url,
    responsavelUserId: db.responsavel_user_id,
    createdAt: db.created_at || db.createdAt,
    vinculoOrcamentario: db.vinculo_orcamentario,
    origemRecurso: db.origem_recurso,
    contratoNumero: db.contrato_numero,
    vigenciaConvenio: db.vigencia_convenio,
    numeroConvenio: db.numero_convenio,
    dataAssinatura: db.data_assinatura,
    dataClausulaSuspensiva: db.data_clausula_suspensiva,
    dataAprovacaoProjetoSudema: db.data_aprovacao_projeto_sudema,
    dataPublicacaoEdital: db.data_publicacao_edital,
    empresaGanhadora: db.empresa_ganhadora,
    vigenciaContratoEmpresa: db.vigencia_contrato_empresa,
    situacao: db.situacao,
    contratoGigov: db.contrato_gigov,
    portaria: db.portaria,
});

export const toDBAgreement = (a: Agreement) => ({
    id: a.id,
    municipality_id: a.municipalityId,
    agreement_number: a.agreementNumber,
    objeto: a.objeto,
    ministerio_secretaria: a.ministerioSecretaria,
    programa: a.programa,
    esfera: a.esfera,
    sistema: a.sistema,
    tipo: a.tipo,
    status: a.status,
    valor_total: a.valorTotal,
    valor_concedente: a.valorConcedente,
    contrapartida: a.contrapartida,
    parlamentar: a.parlamentar,
    notas_tecnicas_assp: a.notasTecnicasASSP,
    documentos_url: a.documentosUrl,
    responsavel_user_id: a.responsavelUserId,
    vinculo_orcamentario: a.vinculoOrcamentario,
    origem_recurso: a.origemRecurso,
    vigencia_convenio: a.vigenciaConvenio,
    numero_convenio: a.numeroConvenio,
    data_assinatura: a.dataAssinatura,
    data_clausula_suspensiva: a.dataClausulaSuspensiva,
    data_aprovacao_projeto_sudema: a.dataAprovacaoProjetoSudema,
    data_publicacao_edital: a.dataPublicacaoEdital,
    empresa_ganhadora: a.empresaGanhadora,
    vigencia_contrato_empresa: a.vigenciaContratoEmpresa,
    situacao: a.situacao,
    contrato_gigov: a.contratoGigov,
});

/** Versão reduzida para batch import */
export const toDBAgreementBatch = (a: Agreement) => ({
    municipality_id: a.municipalityId,
    numero_convenio: a.agreementNumber,
    objeto: a.objeto,
    ministerio_secretaria: a.ministerioSecretaria,
    valor_total: a.valorTotal,
    status: a.status,
    vigencia_convenio: a.vigenciaConvenio,
});

// ── MUNICIPALITIES ──────────────────────────────────────────

export const fromDBMunicipality = (db: any): Municipality => ({
    id: db.id,
    nome: db.nome,
    uf: db.uf,
    ibge: db.ibge,
    contatosPrincipais: db.contatos_principais || db.contatosPrincipais,
    createdAt: db.created_at || db.createdAt,
    entidadeProponente: db.entidade_proponente || db.entidadeProponente,
    cnpj: db.cnpj,
    endereco: db.endereco,
    cidade: db.cidade,
    cep: db.cep,
    telefone: db.telefone,
    banco: db.banco,
    agencia: db.agencia,
    pracaPagamento: db.praca_pagamento || db.pracaPagamento,
    responsavelNome: db.responsavel_nome || db.responsavelNome,
    responsavelCpf: db.responsavel_cpf || db.responsavelCpf,
    responsavelRg: db.responsavel_rg || db.responsavelRg,
    responsavelCargo: db.responsavel_cargo || db.responsavelCargo,
    responsavelFuncao: db.responsavel_funcao || db.responsavelFuncao,
    responsavelEndereco: db.responsavel_endereco || db.responsavelEndereco,
    responsavelCep: db.responsavel_cep || db.responsavelCep,
});

export const toDBMunicipality = (m: Municipality) => ({
    id: m.id,
    nome: m.nome,
    uf: m.uf,
    ibge: m.ibge,
    contatos_principais: m.contatosPrincipais,
    entidade_proponente: m.entidadeProponente,
    cnpj: m.cnpj,
    endereco: m.endereco,
    cidade: m.cidade,
    cep: m.cep,
    telefone: m.telefone,
    banco: m.banco,
    agencia: m.agencia,
    praca_pagamento: m.pracaPagamento,
    responsavel_nome: m.responsavelNome,
    responsavel_cpf: m.responsavelCpf,
    responsavel_rg: m.responsavelRg,
    responsavel_cargo: m.responsavelCargo,
    responsavel_funcao: m.responsavelFuncao,
    responsavel_endereco: m.responsavelEndereco,
    responsavel_cep: m.responsavelCep,
});

// ── ALERTS ───────────────────────────────────────────────────

export const fromDBAlert = (db: any): Alert => ({
    id: db.id,
    entityType: db.entityType || db.entitytype || db.entity_type,
    entityId: db.entityId || db.entityid || db.entity_id,
    alertType: db.alertType || db.alerttype || db.alert_type,
    title: db.title,
    dueDate: db.dueDate || db.duedate || db.due_date,
    status: db.status,
    assigneeUserId: db.assigneeUserId || db.assigneeuserid || db.assignee_user_id,
    municipalityId: db.municipalityId || db.municipalityid || db.municipality_id,
});

// ── DATE UTILS ───────────────────────────────────────────────

export const parseBrazilianDate = (dateStr: string): Date | null => {
    if (!dateStr) return null;
    const cleanStr = dateStr.trim();

    // Formato DD/MM/AAAA
    const dma = cleanStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (dma) {
        const day = parseInt(dma[1], 10);
        const month = parseInt(dma[2], 10) - 1;
        const year = parseInt(dma[3], 10);
        return new Date(year, month, day);
    }

    // Formato ISO AAAA-MM-DD
    const iso = cleanStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
        return new Date(cleanStr);
    }

    const fallback = new Date(cleanStr);
    return isNaN(fallback.getTime()) ? null : fallback;
};

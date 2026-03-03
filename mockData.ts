
import {
  User, UserRole, Municipality, Proposal, Agreement,
  ProposalStatus, AgreementStatus, PapMacLimit, WorkflowStep,
  DocumentLink, Alert, AlertStatus, GmailMessage, Announcement
} from './types';

export const MOCK_MUNICIPALITIES: Municipality[] = [
  { id: 'm1', nome: 'João Pessoa', uf: 'PB', ibge: '2507507', contatosPrincipais: 'Prefeito Cícero, Sec. Saúde', createdAt: '2023-01-01' },
  { id: 'm2', nome: 'Campina Grande', uf: 'PB', ibge: '2504009', contatosPrincipais: 'Prefeito Bruno, Sec. Finanças', createdAt: '2023-01-01' },
  { id: 'm3', nome: 'Cabedelo', uf: 'PB', ibge: '2503209', contatosPrincipais: 'Prefeito Vitor, Sec. Saúde', createdAt: '2023-01-01' },
  { id: 'm4', nome: 'Natuba', uf: 'PB', ibge: '2509909', contatosPrincipais: 'Prefeito Municipal', createdAt: '2023-01-01' },
  { id: 'm5', nome: 'Algodão de Jandaira', uf: 'PB', ibge: '2500403', contatosPrincipais: 'Prefeito Municipal', createdAt: '2023-01-01' },
];

export const MOCK_USERS: User[] = [
  { id: 'u1', nome: 'Admin Assessoria', email: 'admin@assessoria.com.br', role: UserRole.ASSESSORIA_ADMIN, municipalityId: null, status: 'ATIVO', createdAt: '2023-01-01' },
  { id: 'u2', nome: 'Prefeito João', email: 'joao@jp.pb.gov.br', role: UserRole.PREFEITO, municipalityId: 'm1', status: 'ATIVO', createdAt: '2023-01-01' },
  { id: 'u3', nome: 'Secretária Maria', email: 'maria@jp.pb.gov.br', role: UserRole.SECRETARIO, municipalityId: 'm1', status: 'ATIVO', createdAt: '2023-01-01' },
];

export const MOCK_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann1',
    title: 'Novas Regras InvestSUS 2025',
    content: 'Prezados gestores, informamos que o Ministério da Saúde publicou novas diretrizes para o cadastro de propostas de equipamentos. Consultem o PDF anexo para detalhes sobre os novos prazos.',
    pdfUrl: 'https://www.gov.br/saude/pt-br/assuntos/noticias/2024/dezembro/saude-divulga-regras-para-investsus/view',
    date: '2025-01-15',
    author: 'Assessoria ASSP',
    isGlobal: true
  },
  {
    id: 'ann2',
    title: 'Ajuste de Teto PAP/MAC - Competência Maio',
    content: 'O Fundo Nacional de Saúde atualizou os valores de repasse. Favor verificar a aba PAP/MAC para conferir o novo limite disponível para o seu município.',
    pdfUrl: 'https://antigo.saude.gov.br/images/pdf/2022/maio/23/Portaria-GM-MS-n---1.130--de-20-de-maio-de-2022.pdf',
    date: '2025-01-10',
    author: 'Equipe Técnica',
    isGlobal: true
  }
];

export const MOCK_PROPOSALS: Proposal[] = [
  {
    id: 'p1', municipalityId: 'm1', proposalNumber: 'PR2024001', objeto: 'Aquisição de Ambulância Tipo A para o SAMU',
    // Fix: Added missing 'sistema' property to match Proposal interface
    ministerioSecretaria: 'Ministério da Saúde', programa: 'InvestSUS',
    tipo: 'Emenda', esfera: 'Federal', sistema: 'INVESTSUS', origemRecurso: 'InvestSUS',
    status: ProposalStatus.EM_ANALISE, valorTotal: 250000, valorConcedente: 230000, contrapartida: 20000,
    parlamentar: 'Deputado Federal X', notasTecnicasASSP: 'Aguardando validação do chassi junto ao SISMOB.',
    documentosUrl: 'https://drive.google.com/test',
    dataCadastro: '2024-01-10', responsavelUserId: 'u3', observacoes: 'Aguardando parecer técnico',
    createdAt: '2024-01-10',
    vinculoOrcamentario: 'PAP'
  },
  {
    id: 'p2', municipalityId: 'm2', proposalNumber: 'PR2024002', objeto: 'Reforma e Ampliação da UBS Centro',
    // Fix: Added missing 'sistema' property to match Proposal interface
    ministerioSecretaria: 'SISMOB', programa: 'SISMOB',
    tipo: 'Programa', esfera: 'Federal', sistema: 'SISMOB', origemRecurso: 'Contrato GIGOV',
    status: ProposalStatus.DILIGENCIA, valorTotal: 450000, valorConcedente: 420000, contrapartida: 30000,
    parlamentar: 'Senador Y', notasTecnicasASSP: 'Pendente ART do engenheiro municipal.',
    documentosUrl: 'https://drive.google.com/test',
    dataCadastro: '2024-02-15', responsavelUserId: 'u1', observacoes: 'Complementar documentos de solo',
    createdAt: '2024-02-15',
    vinculoOrcamentario: 'NENHUM'
  },
];

export const MOCK_AGREEMENTS: Agreement[] = [
  {
    id: 'a1', municipalityId: 'm1', agreementNumber: 'CV88990', objeto: 'Construção da Policlínica Municipal Setor Sul',
    // Fix: Added missing 'sistema' and corrected 'tipo' to match Agreement interface and InstrumentoTipo enum
    ministerioSecretaria: 'Fundo Nacional de Saúde', programa: 'InvestSUS',
    tipo: 'Emenda', esfera: 'Federal', sistema: 'INVESTSUS', origemRecurso: 'InvestSUS',
    status: AgreementStatus.EM_EXECUCAO, valorTotal: 1200000, valorConcedente: 1100000, contrapartida: 100000,
    parlamentar: 'Bancada Federal PB', notasTecnicasASSP: 'Obra em 35% de execução conforme última medição.',
    documentosUrl: 'https://drive.google.com/test',
    vigenciaInicio: '2023-06-01', vigenciaFim: '2025-06-01', dataClausulaSuspensiva: '2024-12-30',
    responsavelUserId: 'u1', createdAt: '2023-06-01',
    vinculoOrcamentario: 'NENHUM'
  },
];

export const MOCK_PAP_MAC: PapMacLimit[] = [
  { id: 'pm1', municipalityId: 'm1', competencia: '202405', limitePAP: 150000.50, limiteMAC: 890000.00, fonte: 'Portaria 123/2024', observacoes: 'Ajuste anual de teto.', updatedAt: '2024-05-01' }
];

export const MOCK_WORKFLOWS: WorkflowStep[] = [
  { id: 'w1', entityType: 'PROPOSAL', entityId: 'p1', etapa: 'Início', descricao: 'Proposta inserida no sistema', dataEtapa: '2024-01-10', createdByUserId: 'u3' },
  { id: 'w2', entityType: 'PROPOSAL', entityId: 'p1', etapa: 'Análise', descricao: 'Enviado para análise da assessoria', dataEtapa: '2024-01-12', createdByUserId: 'u1' },
];

export const MOCK_DOCS: DocumentLink[] = [
  { id: 'd1', entityType: 'PROPOSAL', entityId: 'p1', tipoDocumento: 'Plano de Trabalho', nomeDocumento: 'plano_v1.pdf', driveUrl: 'https://drive.google.com/test', observacoes: 'Versão final assinada', size: '2.5 MB', createdByUserId: 'u3' }
];

export const MOCK_ALERTS: Alert[] = [
  { id: 'al1', entityType: 'AGREEMENT', entityId: 'a1', alertType: 'VIGENCIA_90D', title: 'Vencimento de Convênio em 90 dias', dueDate: '2025-03-01', status: AlertStatus.ATIVO, assigneeUserId: 'u1', municipalityId: 'm1' }
];

export const MOCK_EMAILS: GmailMessage[] = [
  { id: 'e1', gmailMessageId: 'msg123', from: 'ministerio@saude.gov.br', subject: 'Referente à Proposta PR2024001', snippet: 'Prezados, informamos que a análise técnica foi concluída...', date: '2024-03-20', entityType: 'PROPOSAL', entityId: 'p1' }
];

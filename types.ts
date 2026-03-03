
export enum UserRole {
  ASSESSORIA_ADMIN = 'ASSESSORIA_ADMIN',
  COLABORADOR_ASSP = 'COLABORADOR_ASSP',
  PREFEITO = 'PREFEITO',
  SECRETARIO = 'SECRETARIO',
  TECNICO_PREFEITURA = 'TECNICO_PREFEITURA'
}

export enum ProposalStatus {
  RASCUNHO = 'RASCUNHO',
  CADASTRADA = 'CADASTRADA',
  EM_ANALISE = 'EM_ANALISE',
  DILIGENCIA = 'DILIGENCIA',
  APROVADA = 'APROVADA',
  REPROVADA = 'REPROVADA',
  CANCELADA = 'CANCELADA'
}

export enum AgreementStatus {
  ASSINADO = 'ASSINADO',
  EM_EXECUCAO = 'EM_EXECUCAO',
  SUSPENSO = 'SUSPENSO',
  PRESTACAO_CONTAS = 'PRESTACAO_CONTAS',
  ENCERRADO = 'ENCERRADO',
  CANCELADO = 'CANCELADO'
}

export enum AlertStatus {
  ATIVO = 'ATIVO',
  DISPARADO = 'DISPARADO',
  RESOLVIDO = 'RESOLVIDO'
}

export type VinculoOrcamentario = 'PAP' | 'MAC' | 'NENHUM';
export type InstrumentoEsfera = 'Federal' | 'Estadual' | 'Outros';
export type InstrumentoSistema = 'Transferegov' | 'SISMOB' | 'SIMEC' | 'INVESTSUS' | 'Outros';
export type InstrumentoTipo = 'Emenda' | 'Emenda Impositiva' | 'Emenda de Bancada' | 'Programa' | 'Outros';

export interface Municipality {
  id: string;
  nome: string;
  uf: string;
  ibge: string;
  contatosPrincipais: string;
  createdAt: string;

  // Novos campos para cadastro completo
  entidadeProponente?: string;
  cnpj?: string;
  endereco?: string;
  cidade?: string;
  cep?: string;
  telefone?: string;
  banco?: string;
  agencia?: string;
  pracaPagamento?: string;
  responsavelNome?: string;
  responsavelCpf?: string;
  responsavelRg?: string;
  responsavelCargo?: string;
  responsavelFuncao?: string;
  responsavelEndereco?: string;
  responsavelCep?: string;
}

export interface User {
  id: string;
  nome: string;
  email: string;
  password?: string;
  role: UserRole;
  municipalityId: string | null;
  status: 'ATIVO' | 'INATIVO';
  createdAt: string;
}

export interface PapMacLimit {
  id: string;
  municipalityId: string;
  competencia: string;
  limitePAP: number;
  limiteMAC: number;
  fonte: string;
  observacoes: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  pdfUrl: string;
  date: string;
  author: string;
  isGlobal: boolean;
  municipalityId?: string;
}

export interface Proposal {
  id: string;
  municipalityId: string;
  proposalNumber: string;
  objeto: string;
  ministerioSecretaria: string;
  programa: string;
  esfera: InstrumentoEsfera;
  sistema: InstrumentoSistema;
  tipo: InstrumentoTipo;
  status: ProposalStatus;
  valorTotal: number;
  valorConcedente: number;
  contrapartida: number;
  parlamentar: string;
  notasTecnicasASSP: string;
  documentosUrl: string;
  dataCadastro: string;
  responsavelUserId: string;
  observacoes: string;
  createdAt: string;
  vinculoOrcamentario: VinculoOrcamentario;
  origemRecurso: string;
  contratoNumero?: string;
  dataClausulaSuspensiva?: string;
  portaria?: string;
}

export interface Agreement {
  id: string;
  municipalityId: string;
  agreementNumber: string;
  objeto: string;
  ministerioSecretaria: string;
  programa: string;
  esfera: InstrumentoEsfera;
  sistema: InstrumentoSistema;
  tipo: InstrumentoTipo;
  status: AgreementStatus;
  valorTotal: number;
  valorConcedente: number;
  contrapartida: number;
  parlamentar: string;
  notasTecnicasASSP: string;
  documentosUrl: string;
  responsavelUserId: string;
  createdAt: string;
  vinculoOrcamentario: VinculoOrcamentario;
  origemRecurso: string;
  contratoNumero?: string;

  // Novos campos sincronizados com o Supabase
  vigenciaConvenio?: string;
  numeroConvenio?: string;
  dataAssinatura?: string;
  dataClausulaSuspensiva?: string;
  dataAprovacaoProjetoSudema?: string;
  dataPublicacaoEdital?: string;
  empresaGanhadora?: string;
  vigenciaContratoEmpresa?: string;
  situacao?: string;
  contratoGigov?: string;
  portaria?: string;

  // Campos legados (removidos do banco, mas mantidos para compatibilidade temporária se necessário)
  vigenciaInicio?: string;
  vigenciaFim?: string;
  dataFinalClausulaSuspensiva?: string;
}

export interface WorkflowStep {
  id: string;
  entityType: 'PROPOSAL' | 'AGREEMENT';
  entityId: string;
  etapa: string;
  descricao: string;
  dataEtapa: string;
  createdByUserId: string;
}

export interface DocumentLink {
  id: string;
  entityType: 'PROPOSAL' | 'AGREEMENT';
  entityId: string;
  tipoDocumento: string;
  nomeDocumento: string;
  driveUrl: string;
  observacoes: string;
  size?: string;
  createdByUserId: string;
}

export interface Alert {
  id: string;
  entityType: 'PROPOSAL' | 'AGREEMENT';
  entityId: string;
  alertType: 'VIGENCIA_90D' | 'SUSPENSIVA_60D' | 'VIGENCIA_VENCIDA';
  title: string;
  dueDate: string;
  status: AlertStatus;
  assigneeUserId: string;
  municipalityId: string;
}

export interface GmailMessage {
  id: string;
  gmailMessageId: string;
  from: string;
  subject: string;
  snippet: string;
  date: string;
  entityType?: 'PROPOSAL' | 'AGREEMENT';
  entityId?: string;
}

export interface OficioData {
  corpo_texto_ia: string;
  assunto_oficio: string;
  cidade_prefeitura: string;
  nome_prefeito: string;
  nome_destinatario: string;
  cargo_destinatario: string;
  orgao_destino: string;
  endereco_destino: string;
  numero_oficio: string;
  ano: string;
  data_extenso: string;
  cargo_destinatario_curto: string;
  municipalityId: string;
}

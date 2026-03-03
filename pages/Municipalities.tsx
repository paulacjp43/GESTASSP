
import React, { useState } from 'react';
import { Building2, Plus, Edit2, Trash2, Phone, Mail, MapPin, X, Save, Search, Sparkles, FileText, Send, Key } from 'lucide-react';
import { useData } from '../DataContext';
import { Municipality } from '../types';
import { startGoogleAuth } from '../services/DriveService';

const MunicipalitiesPage: React.FC = () => {
  const { municipalities, addMunicipality, updateMunicipality, handleActionGenerateOficio, oficioStatus } = useData();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMunicipality, setEditingMunicipality] = useState<Municipality | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isOficioModalOpen, setIsOficioModalOpen] = useState(false);
  const [oficioContext, setOficioContext] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedMuniOficio, setSelectedMuniOficio] = useState<Municipality | null>(null);
  const [oficioMetadata, setOficioMetadata] = useState({
    nome_destinatario: '',
    cargo_destinatario: '',
    orgao_destino: '',
    endereco_destino: '',
    assunto_oficio: '',
    numero_oficio: ''
  });

  const [formData, setFormData] = useState<Partial<Municipality>>({
    nome: '',
    uf: 'PB',
    ibge: '',
    contatosPrincipais: '',
    entidadeProponente: '',
    cnpj: '',
    endereco: '',
    cidade: '',
    cep: '',
    telefone: '',
    banco: '',
    agencia: '',
    pracaPagamento: '',
    responsavelNome: '',
    responsavelCpf: '',
    responsavelRg: '',
    responsavelCargo: '',
    responsavelFuncao: '',
    responsavelEndereco: '',
    responsavelCep: ''
  });

  const handleOpenModal = (mun?: Municipality) => {
    if (mun) {
      setEditingMunicipality(mun);
      setFormData(mun);
    } else {
      setEditingMunicipality(null);
      setFormData({
        id: crypto.randomUUID(),
        nome: '',
        uf: 'PB',
        ibge: '',
        contatosPrincipais: '',
        createdAt: new Date().toISOString(),
        entidadeProponente: '',
        cnpj: '',
        endereco: '',
        cidade: '',
        cep: '',
        telefone: '',
        banco: '',
        agencia: '',
        pracaPagamento: '',
        responsavelNome: '',
        responsavelCpf: '',
        responsavelRg: '',
        responsavelCargo: '',
        responsavelFuncao: '',
        responsavelEndereco: '',
        responsavelCep: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMunicipality) {
        await updateMunicipality(formData as Municipality);
      } else {
        await addMunicipality(formData as Municipality);
      }
      setIsModalOpen(false);
      alert('Informações salvas com sucesso!');
    } catch (err: any) {
      console.error('Erro ao salvar município:', err);
      alert('Erro ao salvar: ' + (err.message || 'Verifique se as colunas no banco de dados foram criadas.'));
    }
  };

  const filteredMunicipalities = municipalities.filter(m =>
    m.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    m.ibge.includes(searchTerm)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Prefeituras Atendidas</h1>
          <p className="text-slate-500">Gestão de entes municipais e configurações de instância.</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center space-x-2 shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all"
        >
          <Plus size={20} />
          <span>Nova Prefeitura</span>
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Filtrar por nome ou código IBGE..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl font-medium"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMunicipalities.map(mun => (
          <div key={mun.id} className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 hover:shadow-xl transition-all group">
            <div className="flex items-start justify-between mb-4">
              <div className="bg-indigo-50 p-4 rounded-2xl text-indigo-600 group-hover:scale-110 transition-transform">
                <Building2 size={28} />
              </div>
              <div className="flex space-x-1">
                <button
                  onClick={() => handleOpenModal(mun)}
                  className="p-2 text-slate-300 hover:text-amber-600 hover:bg-amber-50 rounded-xl transition-all"
                >
                  <Edit2 size={18} />
                </button>
              </div>
            </div>

            <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">{mun.nome}</h3>
            <div className="flex items-center text-xs text-slate-400 font-bold mt-1 uppercase tracking-wider">
              <MapPin size={14} className="mr-1 text-indigo-400" />
              {mun.uf} — IBGE: {mun.ibge}
            </div>

            <div className="mt-6 space-y-3 pt-4 border-t border-slate-50">
              <div className="flex items-start space-x-3 text-sm">
                <Phone size={16} className="text-indigo-500 mt-0.5 shrink-0" />
                <span className="text-slate-600 font-medium">{mun.contatosPrincipais || 'Sem contatos registrados'}</span>
              </div>
              <div className="flex items-center space-x-3 text-sm">
                <Mail size={16} className="text-indigo-500 shrink-0" />
                <span className="text-slate-400 italic">gestao@{mun.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, '')}.pb.gov.br</span>
              </div>
            </div>

            <div className="flex flex-col space-y-2 text-right">
              <button
                onClick={() => {
                  setSelectedMuniOficio(mun);
                  setIsOficioModalOpen(true);
                }}
                className="text-[10px] font-black text-indigo-600 uppercase tracking-widest flex items-center justify-end hover:text-indigo-800 transition-colors"
              >
                <Sparkles size={12} className="mr-1" />
                Gerar Ofício com IA
              </button>
              <button
                onClick={() => handleOpenModal(mun)}
                className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:underline"
              >
                Configurar Painel
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* MODAL DE GERAÇÃO DE OFÍCIO */}
      {isOficioModalOpen && selectedMuniOficio && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-[2.5rem] w-full max-w-2xl shadow-2xl overflow-hidden border border-slate-100">
            <div className="p-8 border-b flex justify-between items-center bg-indigo-50/50">
              <div className="flex items-center space-x-3">
                <div className="bg-white p-3 rounded-2xl text-indigo-600 shadow-sm">
                  <Sparkles size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight text-slate-800">Automação de Ofício</h2>
                  <p className="text-xs font-bold text-indigo-600/70 uppercase tracking-widest">{selectedMuniOficio.nome}</p>
                </div>
              </div>
              <button onClick={() => setIsOficioModalOpen(false)} className="p-2 hover:bg-white rounded-full transition-all text-slate-400">
                <X size={24} />
              </button>
            </div>

            <div className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
              {/* Contexto da IA */}
              <div className="space-y-4">
                <h3 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] border-b pb-2">1. Conteúdo Gerado por IA</h3>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Breve descrição do que deve constar no ofício</label>
                <textarea
                  rows={4}
                  value={oficioContext}
                  onChange={e => setOficioContext(e.target.value)}
                  className="w-full px-6 py-4 rounded-3xl bg-slate-50 border border-slate-200 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 font-medium text-slate-700 transition-all"
                  placeholder="Ex: Solicitar liberação de parcelas do convênio 123/2023 referente à pavimentação asfáltica..."
                />
              </div>

              {/* Metadados do Ofício */}
              <div className="space-y-4 pt-4">
                <h3 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] border-b pb-2">2. Destinatário e Identificação</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Nº do Ofício</label>
                    <input
                      value={oficioMetadata.numero_oficio}
                      onChange={e => setOficioMetadata({ ...oficioMetadata, numero_oficio: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-slate-50 border border-slate-100 focus:ring-2 focus:ring-indigo-500 font-bold"
                      placeholder="Ex: 045/2024"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Assunto</label>
                    <input
                      value={oficioMetadata.assunto_oficio}
                      onChange={e => setOficioMetadata({ ...oficioMetadata, assunto_oficio: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-slate-50 border border-slate-100 focus:ring-2 focus:ring-indigo-500 font-bold"
                      placeholder="Ex: Requerimento de Verba"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Destinatário (Nome)</label>
                    <input
                      value={oficioMetadata.nome_destinatario}
                      onChange={e => setOficioMetadata({ ...oficioMetadata, nome_destinatario: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-slate-50 border border-slate-100 focus:ring-2 focus:ring-indigo-500 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Cargo</label>
                    <input
                      value={oficioMetadata.cargo_destinatario}
                      onChange={e => setOficioMetadata({ ...oficioMetadata, cargo_destinatario: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-slate-50 border border-slate-100 focus:ring-2 focus:ring-indigo-500 font-bold"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Órgão Destino</label>
                    <input
                      value={oficioMetadata.orgao_destino}
                      onChange={e => setOficioMetadata({ ...oficioMetadata, orgao_destino: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-slate-50 border border-slate-100 focus:ring-2 focus:ring-indigo-500 font-bold"
                      placeholder="Ex: Ministério da Saúde"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Endereço Destino</label>
                    <input
                      value={oficioMetadata.endereco_destino}
                      onChange={e => setOficioMetadata({ ...oficioMetadata, endereco_destino: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl bg-slate-50 border border-slate-100 focus:ring-2 focus:ring-indigo-500 font-bold"
                      placeholder="Ex: Esplanada dos Ministérios, Bloco G..."
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-8 bg-slate-50 border-t flex items-center justify-between">
              <div className="flex flex-col gap-1 max-w-[200px]">
                <p className="text-[10px] font-bold text-slate-400 uppercase leading-relaxed ">
                  A IA redigirá o texto completo seguindo os padrões da ASSP.
                </p>
                {oficioStatus?.includes('NEEDS_AUTH') || oficioStatus?.includes('Authentication') || oficioStatus?.includes('permissão') ? (
                  <button
                    onClick={() => startGoogleAuth()}
                    className="text-[10px] font-black text-rose-600 uppercase tracking-widest flex items-center hover:underline mt-1"
                  >
                    <Key size={12} className="mr-1" />
                    Faltando Permissão: Conectar Agora
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                {oficioStatus?.includes('NEEDS_AUTH') && (
                  <button
                    onClick={() => startGoogleAuth()}
                    className="bg-amber-100 text-amber-700 px-4 py-4 rounded-3xl font-black uppercase text-[10px] tracking-widest hover:bg-amber-200 transition-all border border-amber-200"
                  >
                    Conectar Drive
                  </button>
                )}
                <button
                  disabled={isGenerating || !oficioContext}
                  onClick={async () => {
                    setIsGenerating(true);
                    try {
                      const url = await handleActionGenerateOficio(selectedMuniOficio.id, oficioContext, oficioMetadata);
                      if (url) {
                        setIsOficioModalOpen(false);
                        window.open(url, '_blank');
                      }
                    } catch (err: any) {
                      // Se o erro for de autenticação, o DataContext já alertou, 
                      // mas podemos forçar uma mudança de estado aqui se necessário.
                    } finally {
                      setIsGenerating(false);
                    }
                  }}
                  className={`
                    ${isGenerating ? 'bg-slate-400' : 'bg-indigo-600 hover:bg-indigo-700 shadow-xl shadow-indigo-100'} 
                    text-white px-8 py-4 rounded-3xl font-black uppercase tracking-widest text-xs flex items-center space-x-3 transition-all
                  `}
                >
                  {isGenerating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/20 border-t-white" />
                      <span>{oficioStatus || 'Processando com IA...'}</span>
                    </>
                  ) : (
                    <>
                      <Send size={18} />
                      <span>Gerar Agora</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50">
              <h2 className="text-xl font-black uppercase tracking-tight">
                {editingMunicipality ? 'Editar Prefeitura' : 'Cadastrar Nova Prefeitura'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-8 overflow-y-auto">

              {/* Seção 1: Identificação do Município */}
              <section className="space-y-4">
                <h3 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] border-b pb-2">1. Identificação do Município</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Nome do Município</label>
                    <input
                      required
                      value={formData.nome}
                      onChange={e => setFormData({ ...formData, nome: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-bold"
                      placeholder="Ex: Cabedelo"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">UF</label>
                    <input
                      required
                      maxLength={2}
                      value={formData.uf}
                      onChange={e => setFormData({ ...formData, uf: e.target.value.toUpperCase() })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-black text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Código IBGE</label>
                    <input
                      required
                      value={formData.ibge}
                      onChange={e => setFormData({ ...formData, ibge: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-mono"
                      placeholder="Ex: 2507507"
                    />
                  </div>
                </div>
              </section>

              {/* Seção 2: Dados do Proponente */}
              <section className="space-y-4">
                <h3 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] border-b pb-2">2. Órgão/Entidade Proponente</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Nome da Entidade</label>
                    <input
                      value={formData.entidadeProponente}
                      onChange={e => setFormData({ ...formData, entidadeProponente: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-bold"
                      placeholder="Ex: Prefeitura Municipal de..."
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">CNPJ</label>
                    <input
                      value={formData.cnpj}
                      onChange={e => setFormData({ ...formData, cnpj: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-mono"
                      placeholder="00.000.000/0000-00"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Endereço</label>
                    <input
                      value={formData.endereco}
                      onChange={e => setFormData({ ...formData, endereco: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Cidade</label>
                    <input
                      value={formData.cidade}
                      onChange={e => setFormData({ ...formData, cidade: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">CEP</label>
                    <input
                      value={formData.cep}
                      onChange={e => setFormData({ ...formData, cep: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-mono"
                      placeholder="00000-000"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Telefone</label>
                    <input
                      value={formData.telefone}
                      onChange={e => setFormData({ ...formData, telefone: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                </div>
              </section>

              {/* Seção 3: Dados Bancários */}
              <section className="space-y-4">
                <h3 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] border-b pb-2">3. Dados Bancários</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Banco</label>
                    <input
                      value={formData.banco}
                      onChange={e => setFormData({ ...formData, banco: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Agência</label>
                    <input
                      value={formData.agencia}
                      onChange={e => setFormData({ ...formData, agencia: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Praça de Pagamento</label>
                    <input
                      value={formData.pracaPagamento}
                      onChange={e => setFormData({ ...formData, pracaPagamento: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </section>

              {/* Seção 4: Dados do Responsável */}
              <section className="space-y-4">
                <h3 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] border-b pb-2">4. Nome do Responsável</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Nome do Responsável</label>
                    <input
                      value={formData.responsavelNome}
                      onChange={e => setFormData({ ...formData, responsavelNome: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-bold"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">CPF</label>
                      <input
                        value={formData.responsavelCpf}
                        onChange={e => setFormData({ ...formData, responsavelCpf: e.target.value })}
                        className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">RG / Org. Expedidor</label>
                      <input
                        value={formData.responsavelRg}
                        onChange={e => setFormData({ ...formData, responsavelRg: e.target.value })}
                        className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Cargo</label>
                    <input
                      value={formData.responsavelCargo}
                      onChange={e => setFormData({ ...formData, responsavelCargo: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Função</label>
                    <input
                      value={formData.responsavelFuncao}
                      onChange={e => setFormData({ ...formData, responsavelFuncao: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Endereço Pessoal</label>
                    <input
                      value={formData.responsavelEndereco}
                      onChange={e => setFormData({ ...formData, responsavelEndereco: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">CEP</label>
                    <input
                      value={formData.responsavelCep}
                      onChange={e => setFormData({ ...formData, responsavelCep: e.target.value })}
                      className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>
                </div>
              </section>

              {/* Seção 5: Notas Adicionais */}
              <section className="space-y-4">
                <h3 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] border-b pb-2">5. Outras Informações</h3>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Contatos Principais (Gestão)</label>
                  <textarea
                    rows={3}
                    value={formData.contatosPrincipais}
                    onChange={e => setFormData({ ...formData, contatosPrincipais: e.target.value })}
                    className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                    placeholder="Ex: Prefeito Vitor, Sec. Saúde Maria (83) 99999-9999"
                  />
                </div>
              </section>

              <div className="pt-6 border-t flex justify-end">
                <button type="submit" className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest flex items-center space-x-2 hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100">
                  <Save size={20} />
                  <span>{editingMunicipality ? 'Salvar Alterações' : 'Confirmar Cadastro'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MunicipalitiesPage;


import React, { useState } from 'react';
import {
  Mail, ShieldCheck, RefreshCw, CheckCircle2,
  ExternalLink, Key, Settings, Lock, AlertCircle,
  Database, BellRing
} from 'lucide-react';
import { useData } from '../DataContext';
import { startGoogleAuth, disconnectGoogle } from '../services/DriveService';

const SettingsPage: React.FC = () => {
  const { syncGmailForEntity } = useData();
  const [isConnected, setIsConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);

  const handleConnect = () => {
    setIsSyncing(true);
    // Simula fluxo OAuth2
    setTimeout(() => {
      setIsConnected(true);
      setIsSyncing(false);
      setLastSync(new Date().toLocaleString('pt-BR'));
    }, 1500);
  };

  const handleGlobalSync = () => {
    setIsSyncing(true);
    setTimeout(() => {
      // Trigger sync global (lógica simulada no DataContext)
      setLastSync(new Date().toLocaleString('pt-BR'));
      setIsSyncing(false);
    }, 2000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Configurações do Sistema</h1>
        <p className="text-slate-500 font-medium">Gerencie integrações, chaves de API e preferências da conta.</p>
      </div>

      {/* Card Google Drive & Documentos */}
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="p-4 rounded-2xl shadow-sm bg-blue-50 text-blue-600">
              <Database size={32} />
            </div>
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight">Google Drive & Documentos</h2>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Geração de Ofícios e Sincronização</p>
            </div>
          </div>
          <button
            onClick={async () => {
              try {
                await disconnectGoogle();
                window.location.reload();
              } catch (err) {
                alert('Erro ao desconectar');
              }
            }}
            className="text-[10px] font-black uppercase text-slate-400 hover:text-rose-500 transition-colors"
          >
            Desconectar
          </button>
        </div>

        <div className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest flex items-center">
                <ShieldCheck size={16} className="mr-2 text-blue-600" /> Escopos de Acesso
              </h3>
              <ul className="space-y-2">
                {[
                  'Criar e editar arquivos no Drive (drive.file)',
                  'Gerenciar documentos no Google Docs',
                  'Acesso obrigatório via prompt: consent'
                ].map((item, idx) => (
                  <li key={idx} className="flex items-center text-xs text-slate-500 font-medium">
                    <CheckCircle2 size={12} className="mr-2 text-emerald-500" /> {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Status da Conexão
              </div>
              <button
                onClick={() => startGoogleAuth()}
                className="w-full py-4 rounded-2xl font-black uppercase text-xs tracking-widest transition-all 
                           bg-blue-600 text-white hover:bg-blue-700 shadow-xl shadow-blue-100 
                           flex items-center justify-center space-x-2"
              >
                <Database size={18} />
                <span>Conectar Google Drive</span>
              </button>
              <p className="text-[9px] text-center text-slate-400 font-bold uppercase">
                Necessário para automação de ofícios
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Card Gmail Integration */}
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className={`p-4 rounded-2xl shadow-sm ${isConnected ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-400'}`}>
              <Mail size={32} />
            </div>
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight">Integração Gmail (OAuth2)</h2>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Acesso de Leitura: assppb@gmail.com</p>
            </div>
          </div>
          {isConnected ? (
            <div className="flex items-center space-x-2 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl border border-emerald-100">
              <CheckCircle2 size={16} />
              <span className="text-[10px] font-black uppercase">Conectado</span>
            </div>
          ) : (
            <div className="flex items-center space-x-2 bg-slate-100 text-slate-400 px-4 py-2 rounded-xl border border-slate-200">
              <Lock size={16} />
              <span className="text-[10px] font-black uppercase">Desconectado</span>
            </div>
          )}
        </div>

        <div className="p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest flex items-center">
                <ShieldCheck size={16} className="mr-2 text-indigo-600" /> Permissões Concedidas
              </h3>
              <ul className="space-y-2">
                {['Visualizar mensagens e metadados', 'Pesquisar por números de instrumentos', 'Vincular e-mails automaticamente'].map((item, idx) => (
                  <li key={idx} className="flex items-center text-xs text-slate-500 font-medium">
                    <CheckCircle2 size={12} className="mr-2 text-emerald-500" /> {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
              <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-400">
                <span>Última Sincronização</span>
                <span className="text-indigo-600">{lastSync || 'Nunca'}</span>
              </div>
              <button
                onClick={isConnected ? handleGlobalSync : handleConnect}
                disabled={isSyncing}
                className={`w-full py-4 rounded-2xl font-black uppercase text-xs tracking-widest transition-all flex items-center justify-center space-x-2 ${isConnected
                  ? 'bg-slate-900 text-white hover:bg-slate-800 shadow-xl'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-xl shadow-indigo-100'
                  }`}
              >
                {isSyncing ? <RefreshCw size={18} className="animate-spin" /> : <Key size={18} />}
                <span>{isConnected ? 'Sincronizar Caixa de Entrada' : 'Conectar assppb@gmail.com'}</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex items-start space-x-4">
            <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={20} />
            <div>
              <p className="text-[10px] font-black text-amber-800 uppercase">Regras de Vínculo Automático</p>
              <p className="text-xs text-amber-700 leading-relaxed mt-1">
                O sistema monitora a conta <strong>assppb@gmail.com</strong>. E-mails contendo números como "PR2024001" ou "CV88990" no assunto ou corpo são automaticamente anexados à respectiva Proposta ou Convênio.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Outras Configurações */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-3 mb-2">
            <div className="bg-indigo-50 p-2 rounded-xl text-indigo-600">
              <BellRing size={20} />
            </div>
            <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest">Alertas de Prazos</h3>
          </div>
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
            <span className="text-xs font-bold text-slate-600">Alerta 90 dias antes (Vigência)</span>
            <div className="w-10 h-6 bg-indigo-600 rounded-full flex items-center px-1">
              <div className="w-4 h-4 bg-white rounded-full ml-auto"></div>
            </div>
          </div>
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
            <span className="text-xs font-bold text-slate-600">E-mail automático para o Prefeito</span>
            <div className="w-10 h-6 bg-slate-200 rounded-full flex items-center px-1">
              <div className="w-4 h-4 bg-white rounded-full"></div>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-3 mb-2">
            <div className="bg-indigo-50 p-2 rounded-xl text-indigo-600">
              <Database size={20} />
            </div>
            <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest">Logs de Auditoria</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            O sistema mantém registro de todas as sincronizações de e-mail e alterações manuais de status para conformidade técnica.
          </p>
          <button className="text-indigo-600 text-[10px] font-black uppercase underline flex items-center">
            Acessar Relatório de Logs <ExternalLink size={12} className="ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;

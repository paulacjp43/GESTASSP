
import React, { useState } from 'react';
import { useData } from '../DataContext';
import { useAuth } from '../App';
import { UserRole, Announcement } from '../types';
import {
  Megaphone, Plus, Trash2, FileText, Calendar,
  ExternalLink, X, Save, ShieldCheck, Download
} from 'lucide-react';

const AnnouncementsPage: React.FC = () => {
  const { announcements, addAnnouncement, deleteAnnouncement, municipalities } = useData();
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const isAdmin = user?.role === UserRole.ASSESSORIA_ADMIN;

  const [formData, setFormData] = useState<Partial<Announcement>>({
    title: '',
    content: '',
    pdfUrl: '',
    isGlobal: true,
    municipalityId: undefined
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const newAnn: Announcement = {
      ...formData as Announcement,
      id: Math.random().toString(36).substr(2, 9),
      date: new Date().toISOString().split('T')[0],
      author: user?.nome || 'Assessoria'
    };
    addAnnouncement(newAnn);
    setIsModalOpen(false);
    setFormData({ title: '', content: '', pdfUrl: '', isGlobal: true });
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Deseja realmente remover este comunicado?")) {
      deleteAnnouncement(id);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 uppercase tracking-tight">Mural de Comunicados</h1>
          <p className="text-slate-500 font-medium">Informes oficiais, resoluções e avisos técnicos da Assessoria.</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest flex items-center space-x-2 shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all"
          >
            <Plus size={20} />
            <span>Novo Comunicado</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {announcements.map(ann => (
          <div key={ann.id} className="bg-white rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all overflow-hidden flex flex-col group">
            <div className="p-8 space-y-4 flex-1">
              <div className="flex items-start justify-between">
                <div className="bg-indigo-50 p-3 rounded-2xl text-indigo-600">
                  <Megaphone size={28} />
                </div>
                {isAdmin && (
                  <button
                    onClick={() => handleDelete(ann.id)}
                    className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                  >
                    <Trash2 size={20} />
                  </button>
                )}
              </div>

              <div>
                <h3 className="text-xl font-black text-slate-900 leading-tight uppercase group-hover:text-indigo-600 transition-colors">{ann.title}</h3>
                <div className="flex items-center space-x-4 mt-2">
                  <div className="flex items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <Calendar size={12} className="mr-1" />
                    {new Date(ann.date).toLocaleDateString('pt-BR')}
                  </div>
                  <div className="flex items-center text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
                    <ShieldCheck size={12} className="mr-1" />
                    {ann.author}
                  </div>
                </div>
              </div>

              <p className="text-slate-600 text-sm leading-relaxed">
                {ann.content}
              </p>
            </div>

            {ann.pdfUrl && (
              <div className="px-8 pb-8">
                <a
                  href={ann.pdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-2xl hover:bg-indigo-50 hover:border-indigo-100 transition-all group/link"
                >
                  <div className="flex items-center space-x-3">
                    <div className="bg-white p-2 rounded-xl text-rose-500 shadow-sm">
                      <FileText size={20} />
                    </div>
                    <span className="text-xs font-black uppercase text-slate-600 group-hover/link:text-indigo-600">Ver Documento PDF</span>
                  </div>
                  <ExternalLink size={16} className="text-slate-400" />
                </a>
              </div>
            )}
          </div>
        ))}

        {announcements.length === 0 && (
          <div className="md:col-span-2 py-20 text-center bg-white rounded-[2rem] border border-dashed border-slate-200">
            <div className="bg-slate-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-200">
              <Megaphone size={48} />
            </div>
            <p className="text-slate-400 font-black uppercase text-sm tracking-widest">Nenhum comunicado oficial registrado.</p>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50">
              <h2 className="text-xl font-black uppercase tracking-tight">Publicar Comunicado</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors"><X size={24} /></button>
            </div>
            <form onSubmit={handleSave} className="p-8 space-y-6">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Título do Comunicado</label>
                <input
                  required
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-bold"
                  placeholder="Ex: Novos Prazos de Pactuação"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Conteúdo da Mensagem</label>
                <textarea
                  required
                  rows={4}
                  value={formData.content}
                  onChange={e => setFormData({ ...formData, content: e.target.value })}
                  className="w-full px-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500"
                  placeholder="Descreva o comunicado em detalhes..."
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Link do Anexo (PDF)</label>
                <div className="relative">
                  <FileText className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    value={formData.pdfUrl}
                    onChange={e => setFormData({ ...formData, pdfUrl: e.target.value })}
                    className="w-full pl-12 pr-5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                    placeholder="https://drive.google.com/seu-pdf-aqui"
                  />
                </div>
                <p className="mt-2 text-[8px] text-slate-400 uppercase font-black">Insira o link do documento armazenado no Drive, Dropbox ou portal oficial.</p>
              </div>

              <div className="pt-6 border-t flex justify-end">
                <button type="submit" className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest flex items-center space-x-2 hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100">
                  <Save size={20} />
                  <span>Publicar Informe</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnnouncementsPage;

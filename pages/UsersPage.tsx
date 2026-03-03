
import React, { useState, useEffect } from 'react';
import { 
  Users as UsersIcon, Search, Filter, ShieldCheck, 
  User as UserProfile, Mail, Building2, MoreVertical, 
  Trash2, Edit2, CheckCircle, XCircle, Loader2, X, Save, Key
} from 'lucide-react';
import { User, UserRole } from '../types';
import { MOCK_USERS, MOCK_MUNICIPALITIES } from '../mockData';

const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  
  // Estados para Edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [formData, setFormData] = useState<Partial<User>>({});

  useEffect(() => {
    const loadUsers = () => {
      const localUsers = JSON.parse(localStorage.getItem('registered_users') || '[]');
      setUsers([...MOCK_USERS, ...localUsers]);
      setLoading(false);
    };
    loadUsers();
  }, []);

  const persistUsers = (updatedUsers: User[]) => {
    setUsers(updatedUsers);
    const mockIds = MOCK_USERS.map(m => m.id);
    const localToSave = updatedUsers.filter(u => !mockIds.includes(u.id));
    localStorage.setItem('registered_users', JSON.stringify(localToSave));
  };

  const handleToggleStatus = (userId: string) => {
    const updatedUsers = users.map(u => {
      if (u.id === userId) {
        return { ...u, status: u.status === 'ATIVO' ? 'INATIVO' : 'ATIVO' } as User;
      }
      return u;
    });
    persistUsers(updatedUsers);
  };

  const handleDeleteUser = (userId: string) => {
    if (userId === 'u1') {
      alert("O Administrador Master não pode ser excluído.");
      return;
    }
    if (!window.confirm("Deseja realmente excluir este usuário permanentemente?")) return;
    
    const updatedUsers = users.filter(u => u.id !== userId);
    persistUsers(updatedUsers);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setFormData({ ...user, password: '' });
    setIsModalOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const updatedUsers = users.map(u => {
      if (u.id === editingUser.id) {
        const updated = { ...u, ...formData };
        if (!formData.password) {
          delete (updated as any).password;
        }
        return updated as User;
      }
      return u;
    });
    
    persistUsers(updatedUsers);
    setIsModalOpen(false);
    setEditingUser(null);
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = u.nome.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const getRoleBadge = (role: UserRole) => {
    switch(role) {
      case UserRole.ASSESSORIA_ADMIN: return 'bg-slate-900 text-white';
      case UserRole.COLABORADOR_ASSP: return 'bg-indigo-600 text-white';
      case UserRole.PREFEITO: return 'bg-indigo-100 text-indigo-700';
      case UserRole.SECRETARIO: return 'bg-emerald-100 text-emerald-700';
      default: return 'bg-slate-100 text-slate-600';
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="animate-spin text-indigo-600" size={32} />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Gerenciar Usuários</h1>
          <p className="text-slate-500">Controle de acesso para prefeituras e equipe técnica global.</p>
        </div>
        <div className="bg-white px-4 py-2 rounded-xl border border-slate-200 flex items-center space-x-2">
          <ShieldCheck size={18} className="text-indigo-600" />
          <span className="text-xs font-black uppercase tracking-wider text-slate-600">Acesso Restrito: Master Admin</span>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Buscar por nome ou e-mail..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-100 border-none rounded-xl font-medium focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select 
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-4 py-2 bg-slate-100 border-none rounded-xl font-bold text-slate-600"
        >
          <option value="ALL">Todos os Perfis</option>
          {Object.values(UserRole).map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
            <tr>
              <th className="px-6 py-4">Usuário</th>
              <th className="px-6 py-4">Prefeitura / Escopo</th>
              <th className="px-6 py-4">Perfil</th>
              <th className="px-6 py-4 text-center">Status</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.map(user => (
              <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center space-x-3">
                    <div className="bg-indigo-50 p-2 rounded-full text-indigo-600">
                      <UserProfile size={16} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 text-sm leading-none">{user.nome}</p>
                      <p className="text-xs text-slate-400 mt-1">{user.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  {user.municipalityId ? (
                    <div className="flex items-center space-x-2 text-slate-600">
                      <Building2 size={14} className="text-slate-400" />
                      <span className="text-xs font-bold">{MOCK_MUNICIPALITIES.find(m => m.id === user.municipalityId)?.nome}</span>
                    </div>
                  ) : (
                    <span className="text-[10px] font-black uppercase text-indigo-500 tracking-wider">Acesso Global ASSP</span>
                  )}
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-tight ${getRoleBadge(user.role)}`}>
                    {user.role}
                  </span>
                </td>
                <td className="px-6 py-4 text-center">
                  <button 
                    onClick={() => handleToggleStatus(user.id)}
                    className={`inline-flex items-center space-x-1 px-3 py-1 rounded-full text-[10px] font-bold border transition-all ${
                      user.status === 'ATIVO' 
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100' 
                        : 'bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100'
                    }`}
                  >
                    {user.status === 'ATIVO' ? <CheckCircle size={12} /> : <XCircle size={12} />}
                    <span>{user.status}</span>
                  </button>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end space-x-1">
                    <button 
                      onClick={() => handleOpenEdit(user)}
                      className="p-2 text-slate-400 hover:text-amber-600 transition-colors" 
                      title="Editar Usuário"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button 
                      onClick={() => handleDeleteUser(user.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 transition-colors" 
                      title="Excluir Usuário"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredUsers.length === 0 && (
          <div className="p-20 text-center">
            <UsersIcon size={48} className="mx-auto text-slate-100 mb-4" />
            <p className="text-slate-400 font-bold uppercase tracking-widest text-sm">Nenhum usuário localizado.</p>
          </div>
        )}
      </div>

      {/* Modal de Edição */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50 shrink-0">
              <h2 className="text-xl font-black uppercase tracking-tight text-slate-800">Editar Usuário</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="p-8 space-y-5 overflow-y-auto">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Nome Completo</label>
                <input 
                  required 
                  type="text" 
                  value={formData.nome || ''} 
                  onChange={e => setFormData({...formData, nome: e.target.value})} 
                  className="w-full px-5 py-3 rounded-xl border bg-slate-50 focus:ring-2 focus:ring-indigo-500 font-medium text-sm" 
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">E-mail de Acesso</label>
                <input 
                  required 
                  type="email" 
                  value={formData.email || ''} 
                  onChange={e => setFormData({...formData, email: e.target.value})} 
                  className="w-full px-5 py-3 rounded-xl border bg-slate-50 focus:ring-2 focus:ring-indigo-500 font-medium text-sm" 
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Nova Senha (Deixe em branco para não alterar)</label>
                <div className="relative">
                  <Key className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input 
                    type="password" 
                    placeholder="••••••••"
                    value={formData.password || ''} 
                    onChange={e => setFormData({...formData, password: e.target.value})} 
                    className="w-full pl-12 pr-5 py-3 rounded-xl border bg-slate-50 focus:ring-2 focus:ring-indigo-500 font-medium text-sm" 
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Prefeitura / Escopo</label>
                <select 
                  value={formData.municipalityId || ''} 
                  onChange={e => setFormData({...formData, municipalityId: e.target.value || null})} 
                  className="w-full px-5 py-3 rounded-xl border bg-slate-50 font-bold text-slate-600 text-sm"
                >
                  <option value="">Assessoria Geral (Acesso a Todas as Prefeituras)</option>
                  {MOCK_MUNICIPALITIES.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
                <p className="mt-1 text-[8px] text-slate-400 uppercase font-black">Selecione "Assessoria Geral" para usuários que precisam ver todos os dados do sistema.</p>
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Perfil de Acesso</label>
                <select 
                  value={formData.role || ''} 
                  onChange={e => setFormData({...formData, role: e.target.value as UserRole})} 
                  className="w-full px-5 py-3 rounded-xl border bg-slate-50 font-bold text-slate-600 text-sm"
                >
                  {Object.values(UserRole).map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>

              <div className="pt-6 border-t flex gap-3 shrink-0">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-xl font-bold uppercase text-[10px] tracking-wider text-slate-500 bg-slate-100 hover:bg-slate-200"
                >
                  Cancelar
                </button>
                <button 
                  type="submit" 
                  className="flex-1 bg-indigo-600 text-white px-6 py-3 rounded-xl font-black uppercase text-[10px] tracking-widest flex items-center justify-center space-x-2 shadow-lg shadow-indigo-100 hover:bg-indigo-700"
                >
                  <Save size={14} />
                  <span>Salvar Alterações</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-indigo-50 p-6 rounded-[2rem] border border-indigo-100 flex items-center justify-between">
        <div>
          <h4 className="font-black uppercase text-indigo-900 text-sm tracking-tight">Segurança de Dados e Colaboração Global</h4>
          <p className="text-indigo-600 text-xs mt-1">Usuários globais (Colaboradores ASSP) podem visualizar e gerenciar dados de todos os municípios conveniados.</p>
        </div>
        <button className="bg-white text-indigo-600 px-6 py-3 rounded-2xl font-black uppercase text-xs shadow-sm hover:shadow-md transition-all">
          Ver Log de Atividades
        </button>
      </div>
    </div>
  );
};

export default UsersPage;

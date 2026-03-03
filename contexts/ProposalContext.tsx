import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { Proposal } from '../types';
import { supabase } from '../src/lib/supabase';
import { fromDBProposal, toDBProposal } from '../utils/dbMappers';

interface ProposalContextType {
    proposals: Proposal[];
    fetchProposals: () => Promise<void>;
    addProposal: (p: Proposal) => Promise<void>;
    updateProposal: (p: Proposal) => Promise<void>;
    deleteProposal: (id: string) => Promise<void>;
    batchAddProposals: (ps: Proposal[]) => Promise<void>;
}

const ProposalContext = createContext<ProposalContextType | undefined>(undefined);

export const ProposalProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [proposals, setProposals] = useState<Proposal[]>([]);

    const fetchProposals = useCallback(async () => {
        const { data } = await supabase.from('proposals').select('*');
        if (data) setProposals(data.map(fromDBProposal));
    }, []);

    const addProposal = async (p: Proposal) => {
        const { error } = await supabase.from('proposals').insert([toDBProposal(p)]);
        if (error) throw error;
        await fetchProposals();
    };

    const updateProposal = async (p: Proposal) => {
        const { error } = await supabase.from('proposals').update(toDBProposal(p)).eq('id', p.id);
        if (error) throw error;
        await fetchProposals();
    };

    const deleteProposal = async (id: string) => {
        const { error } = await supabase.from('proposals').delete().eq('id', id);
        if (error) throw error;
        await fetchProposals();
    };

    const batchAddProposals = async (ps: Proposal[]) => {
        const dbPs = ps.map(p => {
            // Strip _syncAction and other non-DB fields before mapping
            const { _syncAction, ...cleanP } = p as any;
            return toDBProposal(cleanP);
        });
        const { error } = await supabase.from('proposals').upsert(dbPs, { onConflict: 'id' });
        if (error) {
            console.error('[ProposalContext] batchAddProposals error:', error);
            throw error;
        }
        await fetchProposals();
    };

    return (
        <ProposalContext.Provider value={{
            proposals, fetchProposals,
            addProposal, updateProposal, deleteProposal, batchAddProposals,
        }}>
            {children}
        </ProposalContext.Provider>
    );
};

export const useProposals = () => {
    const context = useContext(ProposalContext);
    if (!context) throw new Error('useProposals must be used within ProposalProvider');
    return context;
};

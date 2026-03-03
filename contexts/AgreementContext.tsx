import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { Agreement } from '../types';
import { supabase } from '../src/lib/supabase';
import { fromDBAgreement, toDBAgreement } from '../utils/dbMappers';

interface AgreementContextType {
    agreements: Agreement[];
    fetchAgreements: () => Promise<void>;
    addAgreement: (a: Agreement) => Promise<void>;
    updateAgreement: (a: Agreement) => Promise<void>;
    deleteAgreement: (id: string) => Promise<void>;
    batchAddAgreements: (as: Agreement[]) => Promise<void>;
    deleteAllAgreements: () => Promise<void>;
}

const AgreementContext = createContext<AgreementContextType | undefined>(undefined);

export const AgreementProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [agreements, setAgreements] = useState<Agreement[]>([]);

    const fetchAgreements = useCallback(async () => {
        const { data } = await supabase.from('agreements').select('*');
        if (data) setAgreements(data.map(fromDBAgreement));
    }, []);

    const addAgreement = async (a: Agreement) => {
        const { error } = await supabase.from('agreements').insert([toDBAgreement(a)]);
        if (error) throw error;
        await fetchAgreements();
    };

    const updateAgreement = async (a: Agreement) => {
        const { error } = await supabase.from('agreements').update(toDBAgreement(a)).eq('id', a.id);
        if (error) throw error;
        await fetchAgreements();
    };

    const deleteAgreement = async (id: string) => {
        await supabase.from('agreements').delete().eq('id', id);
        await fetchAgreements();
    };

    const batchAddAgreements = async (as: Agreement[]) => {
        const dbAs = as.map(a => toDBAgreement(a));
        const { error } = await supabase.from('agreements').upsert(dbAs, { onConflict: 'id' });
        if (error) {
            console.error('[AgreementContext] batchAddAgreements error:', error);
            throw error;
        }
        await fetchAgreements();
    };

    const deleteAllAgreements = async () => {
        await supabase.from('agreements').delete().neq('id', '0');
        await fetchAgreements();
    };

    return (
        <AgreementContext.Provider value={{
            agreements, fetchAgreements,
            addAgreement, updateAgreement, deleteAgreement,
            batchAddAgreements, deleteAllAgreements,
        }}>
            {children}
        </AgreementContext.Provider>
    );
};

export const useAgreements = () => {
    const context = useContext(AgreementContext);
    if (!context) throw new Error('useAgreements must be used within AgreementProvider');
    return context;
};

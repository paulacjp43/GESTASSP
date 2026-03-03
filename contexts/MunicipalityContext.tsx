import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { Municipality } from '../types';
import { supabase } from '../src/lib/supabase';
import { fromDBMunicipality, toDBMunicipality } from '../utils/dbMappers';

interface MunicipalityContextType {
    municipalities: Municipality[];
    fetchMunicipalities: () => Promise<void>;
    addMunicipality: (m: Municipality) => Promise<void>;
    updateMunicipality: (m: Municipality) => Promise<void>;
    deleteMunicipality: (id: string) => Promise<void>;
}

const MunicipalityContext = createContext<MunicipalityContextType | undefined>(undefined);

export const MunicipalityProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [municipalities, setMunicipalities] = useState<Municipality[]>([]);

    const fetchMunicipalities = useCallback(async () => {
        const { data } = await supabase.from('municipalities').select('*');
        if (data) setMunicipalities(data.map(fromDBMunicipality));
    }, []);

    const addMunicipality = async (m: Municipality) => {
        await supabase.from('municipalities').insert([toDBMunicipality(m)]);
        await fetchMunicipalities();
    };

    const updateMunicipality = async (m: Municipality) => {
        await supabase.from('municipalities').update(toDBMunicipality(m)).eq('id', m.id);
        await fetchMunicipalities();
    };

    const deleteMunicipality = async (id: string) => {
        await supabase.from('municipalities').delete().eq('id', id);
        await fetchMunicipalities();
    };

    return (
        <MunicipalityContext.Provider value={{
            municipalities, fetchMunicipalities,
            addMunicipality, updateMunicipality, deleteMunicipality,
        }}>
            {children}
        </MunicipalityContext.Provider>
    );
};

export const useMunicipalities = () => {
    const context = useContext(MunicipalityContext);
    if (!context) throw new Error('useMunicipalities must be used within MunicipalityProvider');
    return context;
};

import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { PapMacLimit, Announcement, GmailMessage } from '../types';
import { supabase } from '../src/lib/supabase';
import { GmailService } from '../services/GmailService';
import { Municipality } from '../types';

// ── Ofício & Extras Context ─────────────────────────────────
// Agrupa PapMac, Announcements, Gmail e geração de ofícios

interface ExtrasContextType {
    papMacLimits: PapMacLimit[];
    announcements: Announcement[];
    gmailMessages: GmailMessage[];

    fetchPapMacLimits: () => Promise<void>;
    addPapMacLimit: (l: PapMacLimit) => Promise<void>;
    updatePapMacLimit: (l: PapMacLimit) => Promise<void>;
    deletePapMacLimit: (id: string) => Promise<void>;

    fetchAnnouncements: () => Promise<void>;
    addAnnouncement: (ann: Announcement) => Promise<void>;
    deleteAnnouncement: (id: string) => Promise<void>;

    syncGmailForEntity: (
        entityType: 'PROPOSAL' | 'AGREEMENT',
        entityId: string,
        searchKey: string
    ) => void;
    globalGmailSync: () => void;
}

const ExtrasContext = createContext<ExtrasContextType | undefined>(undefined);

export const ExtrasProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [papMacLimits, setPapMacLimits] = useState<PapMacLimit[]>([]);
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [gmailMessages, setGmailMessages] = useState<GmailMessage[]>([]);

    // ── PapMac mappers ──────────────────────────────────────────
    const fromDBPapMac = (db: any): PapMacLimit => ({
        id: db.id,
        municipalityId: db.municipality_id ?? db.municipalityId,
        competencia: db.competencia,
        limitePAP: Number(db.limite_pap ?? db.limitePAP) || 0,
        limiteMAC: Number(db.limite_mac ?? db.limiteMAC) || 0,
        fonte: db.fonte ?? '',
        observacoes: db.observacoes ?? '',
        updatedAt: db.updated_at ?? db.updatedAt ?? '',
    });

    const toDBPapMac = (l: PapMacLimit) => ({
        id: l.id,
        municipality_id: l.municipalityId,
        competencia: l.competencia,
        limite_pap: l.limitePAP,
        limite_mac: l.limiteMAC,
        fonte: l.fonte,
        observacoes: l.observacoes,
        updated_at: l.updatedAt,
    });

    // ── PapMac ────────────────────────────────────────────────
    const fetchPapMacLimits = useCallback(async () => {
        const { data } = await supabase.from('pap_mac_limits').select('*');
        if (data) setPapMacLimits(data.map(fromDBPapMac));
    }, []);

    const addPapMacLimit = async (l: PapMacLimit) => {
        await supabase.from('pap_mac_limits').insert([toDBPapMac(l)]);
        await fetchPapMacLimits();
    };

    const updatePapMacLimit = async (l: PapMacLimit) => {
        await supabase.from('pap_mac_limits').update(toDBPapMac(l)).eq('id', l.id);
        await fetchPapMacLimits();
    };

    const deletePapMacLimit = async (id: string) => {
        await supabase.from('pap_mac_limits').delete().eq('id', id);
        await fetchPapMacLimits();
    };

    // ── Announcements ─────────────────────────────────────────
    const fetchAnnouncements = useCallback(async () => {
        const { data } = await supabase.from('announcements').select('*');
        if (data) setAnnouncements(data);
    }, []);

    const addAnnouncement = async (ann: Announcement) => {
        await supabase.from('announcements').insert([ann]);
        await fetchAnnouncements();
    };

    const deleteAnnouncement = async (id: string) => {
        await supabase.from('announcements').delete().eq('id', id);
        await fetchAnnouncements();
    };

    // ── Gmail ─────────────────────────────────────────────────
    const syncGmailForEntity = async (_type: string, _id: string, key: string) => {
        try {
            const messages = await GmailService.searchEmails(key);
            setGmailMessages(messages);
            alert(`Sincronização concluída! ${messages.length} e-mail(s) encontrado(s).`);
        } catch (err) {
            console.error(err);
            alert('Erro ao sincronizar Gmail.');
        }
    };

    const globalGmailSync = async () => {
        try {
            const messages = await GmailService.searchEmails('convênio OR proposta');
            setGmailMessages(messages);
        } catch (err) {
            console.error(err);
        }
    };

    return (
        <ExtrasContext.Provider value={{
            papMacLimits, announcements, gmailMessages,
            fetchPapMacLimits, addPapMacLimit, updatePapMacLimit, deletePapMacLimit,
            fetchAnnouncements, addAnnouncement, deleteAnnouncement,
            syncGmailForEntity, globalGmailSync,
        }}>
            {children}
        </ExtrasContext.Provider>
    );
};

export const useExtras = () => {
    const context = useContext(ExtrasContext);
    if (!context) throw new Error('useExtras must be used within ExtrasProvider');
    return context;
};

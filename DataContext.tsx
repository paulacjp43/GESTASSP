// ─────────────────────────────────────────────────────────────
// DataContext.tsx — Backward-Compatible Wrapper
//
// Este arquivo mantém a API original (useData, DataProvider)
// mas internamente delega para os contextos especializados
// em contexts/*.tsx.
//
// MIGRAÇÃO GRADUAL: Páginas podem ser atualizadas uma a uma
// para importar diretamente de contexts/AppProvider.tsx:
//   import { useProposals } from './contexts/AppProvider';
//
// Quando todas as páginas migrarem, este arquivo pode ser removido.
// ─────────────────────────────────────────────────────────────

import React, { createContext, useContext, ReactNode } from 'react';
import {
  Proposal, Agreement, Municipality, PapMacLimit,
  Alert, GmailMessage, Announcement
} from './types';

// Importa os providers e hooks dos contextos especializados
import { AppProvider as ComposedProvider } from './contexts/AppProvider';
import { useProposals } from './contexts/ProposalContext';
import { useAgreements } from './contexts/AgreementContext';
import { useMunicipalities } from './contexts/MunicipalityContext';
import { useAlerts } from './contexts/AlertContext';
import { useExtras } from './contexts/ExtrasContext';

// ── Interface original mantida 100% ─────────────────────────
interface DataContextType {
  proposals: Proposal[];
  agreements: Agreement[];
  municipalities: Municipality[];
  papMacLimits: PapMacLimit[];
  alerts: Alert[];
  gmailMessages: GmailMessage[];
  announcements: Announcement[];

  addProposal: (p: Proposal) => Promise<void>;
  updateProposal: (p: Proposal) => Promise<void>;
  deleteProposal: (id: string) => Promise<void>;
  batchAddProposals: (ps: Proposal[]) => Promise<void>;

  addAgreement: (a: Agreement) => Promise<void>;
  updateAgreement: (a: Agreement) => Promise<void>;
  deleteAgreement: (id: string) => Promise<void>;
  batchAddAgreements: (as: Agreement[]) => Promise<void>;
  deleteAllAgreements: () => Promise<void>;

  addMunicipality: (m: Municipality) => Promise<void>;
  updateMunicipality: (m: Municipality) => Promise<void>;
  deleteMunicipality: (id: string) => Promise<void>;

  addPapMacLimit: (l: PapMacLimit) => Promise<void>;
  updatePapMacLimit: (l: PapMacLimit) => Promise<void>;
  deletePapMacLimit: (id: string) => Promise<void>;

  addAlert: (alert: Alert) => Promise<void>;
  resolveAlert: (alertId: string) => Promise<void>;
  deleteAlert: (alertId: string) => Promise<void>;
  deleteAllAlerts: () => Promise<void>;
  batchDeleteAlerts: (ids: string[]) => Promise<void>;
  processAlertsRoutine: () => Promise<void>;

  addAnnouncement: (ann: Announcement) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;

  syncGmailForEntity: (
    entityType: 'PROPOSAL' | 'AGREEMENT',
    entityId: string,
    searchKey: string
  ) => void;
  globalGmailSync: () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

// ── Componente Bridge que monta o valor do contexto unificado ─
const DataBridge: React.FC<{ children: ReactNode }> = ({ children }) => {
  const proposalCtx = useProposals();
  const agreementCtx = useAgreements();
  const municipalityCtx = useMunicipalities();
  const alertCtx = useAlerts();
  const extrasCtx = useExtras();

  // Adapta processAlertsRoutine para a assinatura original (sem parâmetros)
  const processAlertsRoutine = async () => {
    await alertCtx.processAlertsRoutine(agreementCtx.agreements, proposalCtx.proposals);
  };

  const value: DataContextType = {
    // Data
    proposals: proposalCtx.proposals,
    agreements: agreementCtx.agreements,
    municipalities: municipalityCtx.municipalities,
    papMacLimits: extrasCtx.papMacLimits,
    alerts: alertCtx.alerts,
    gmailMessages: extrasCtx.gmailMessages,
    announcements: extrasCtx.announcements,

    // Proposals
    addProposal: proposalCtx.addProposal,
    updateProposal: proposalCtx.updateProposal,
    deleteProposal: proposalCtx.deleteProposal,
    batchAddProposals: proposalCtx.batchAddProposals,

    // Agreements
    addAgreement: agreementCtx.addAgreement,
    updateAgreement: agreementCtx.updateAgreement,
    deleteAgreement: agreementCtx.deleteAgreement,
    batchAddAgreements: agreementCtx.batchAddAgreements,
    deleteAllAgreements: agreementCtx.deleteAllAgreements,

    // Municipalities
    addMunicipality: municipalityCtx.addMunicipality,
    updateMunicipality: municipalityCtx.updateMunicipality,
    deleteMunicipality: municipalityCtx.deleteMunicipality,

    // PapMac
    addPapMacLimit: extrasCtx.addPapMacLimit,
    updatePapMacLimit: extrasCtx.updatePapMacLimit,
    deletePapMacLimit: extrasCtx.deletePapMacLimit,

    // Alerts
    addAlert: alertCtx.addAlert,
    resolveAlert: alertCtx.resolveAlert,
    deleteAlert: alertCtx.deleteAlert,
    deleteAllAlerts: alertCtx.deleteAllAlerts,
    batchDeleteAlerts: alertCtx.batchDeleteAlerts,
    processAlertsRoutine,

    // Announcements
    addAnnouncement: extrasCtx.addAnnouncement,
    deleteAnnouncement: extrasCtx.deleteAnnouncement,

    // Gmail & Ofício
    syncGmailForEntity: extrasCtx.syncGmailForEntity,
    globalGmailSync: extrasCtx.globalGmailSync,
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
};

// ── DataProvider — API pública inalterada ────────────────────
export const DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  return (
    <ComposedProvider>
      <DataBridge>
        {children}
      </DataBridge>
    </ComposedProvider>
  );
};

// ── useData — hook original mantido ─────────────────────────
export const useData = () => {
  const context = useContext(DataContext);
  if (!context) throw new Error('useData must be used within a DataProvider');
  return context;
};

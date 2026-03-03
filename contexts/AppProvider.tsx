import React, { ReactNode, useEffect } from 'react';
import { ProposalProvider, useProposals } from './ProposalContext';
import { AgreementProvider, useAgreements } from './AgreementContext';
import { MunicipalityProvider, useMunicipalities } from './MunicipalityContext';
import { AlertProvider, useAlerts } from './AlertContext';
import { ExtrasProvider, useExtras } from './ExtrasContext';

// ── Componente interno que dispara o fetch inicial ──────────
const InitialDataLoader: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { fetchProposals } = useProposals();
    const { fetchAgreements } = useAgreements();
    const { fetchMunicipalities } = useMunicipalities();
    const { fetchAlerts } = useAlerts();
    const { fetchPapMacLimits, fetchAnnouncements } = useExtras();

    useEffect(() => {
        Promise.all([
            fetchProposals(),
            fetchAgreements(),
            fetchMunicipalities(),
            fetchAlerts(),
            fetchPapMacLimits(),
            fetchAnnouncements(),
        ]).catch(err => console.error('Error fetching initial data:', err));
    }, []);

    return <>{children}</>;
};

// ── Provider composto — mantém a mesma API do DataProvider ──
export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    return (
        <ProposalProvider>
            <AgreementProvider>
                <MunicipalityProvider>
                    <AlertProvider>
                        <ExtrasProvider>
                            <InitialDataLoader>
                                {children}
                            </InitialDataLoader>
                        </ExtrasProvider>
                    </AlertProvider>
                </MunicipalityProvider>
            </AgreementProvider>
        </ProposalProvider>
    );
};

// Re-export hooks for direct use
export { useProposals } from './ProposalContext';
export { useAgreements } from './AgreementContext';
export { useMunicipalities } from './MunicipalityContext';
export { useAlerts } from './AlertContext';
export { useExtras } from './ExtrasContext';

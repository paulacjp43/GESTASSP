import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { Alert, AlertStatus, Proposal, Agreement } from '../types';
import { supabase } from '../src/lib/supabase';
import { fromDBAlert, parseBrazilianDate } from '../utils/dbMappers';

interface AlertContextType {
    alerts: Alert[];
    fetchAlerts: () => Promise<void>;
    addAlert: (alert: Alert) => Promise<void>;
    resolveAlert: (alertId: string) => Promise<void>;
    deleteAlert: (alertId: string) => Promise<void>;
    deleteAllAlerts: () => Promise<void>;
    batchDeleteAlerts: (ids: string[]) => Promise<void>;
    processAlertsRoutine: (agreements: Agreement[], proposals: Proposal[]) => Promise<void>;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [alerts, setAlerts] = useState<Alert[]>([]);

    const fetchAlerts = useCallback(async () => {
        const { data } = await supabase.from('alerts').select('*');
        if (data) setAlerts(data.map(fromDBAlert));
    }, []);

    const addAlert = async (alert: Alert) => {
        const dataToSend = {
            ...alert,
            id: alert.id || crypto.randomUUID(),
        };
        await supabase.from('alerts').insert([dataToSend]);
        await fetchAlerts();
    };

    const resolveAlert = async (alertId: string) => {
        await supabase.from('alerts').update({ status: AlertStatus.RESOLVIDO }).eq('id', alertId);
        await fetchAlerts();
    };

    const deleteAlert = async (alertId: string) => {
        await supabase.from('alerts').delete().eq('id', alertId);
        await fetchAlerts();
    };

    const deleteAllAlerts = async () => {
        await supabase.from('alerts').delete().neq('id', '0');
        await fetchAlerts();
    };

    const batchDeleteAlerts = async (ids: string[]) => {
        await supabase.from('alerts').delete().in('id', ids);
        await fetchAlerts();
    };

    /**
     * Processa alertas de vigência e cláusula suspensiva.
     * Recebe agreements e proposals como parâmetros para evitar dependência circular.
     */
    const processAlertsRoutine = async (agreements: Agreement[], proposals: Proposal[]) => {
        try {
            const hoje = new Date();
            const novosAlertas: any[] = [];

            // 1. Analisar Convênios
            agreements.forEach(ag => {
                // A. Vigência (90 dias)
                if (ag.vigenciaConvenio) {
                    const dataFim = parseBrazilianDate(ag.vigenciaConvenio);
                    if (dataFim) {
                        const diffDays = Math.ceil((dataFim.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));

                        if (diffDays <= 0) {
                            novosAlertas.push({
                                id: crypto.randomUUID(),
                                entityType: 'AGREEMENT',
                                entityId: ag.id,
                                alertType: 'VIGENCIA_VENCIDA',
                                title: `Vigência Encerrada: ${ag.agreementNumber || ag.objeto.substring(0, 20)}`,
                                dueDate: ag.vigenciaConvenio,
                                status: AlertStatus.ATIVO,
                                municipalityId: ag.municipalityId,
                                assigneeUserId: null,
                            });
                        } else if (diffDays <= 90) {
                            novosAlertas.push({
                                id: crypto.randomUUID(),
                                entityType: 'AGREEMENT',
                                entityId: ag.id,
                                alertType: 'VIGENCIA_90D',
                                title: `Vencimento em ${diffDays} dias: ${ag.agreementNumber || ag.objeto.substring(0, 20)}`,
                                dueDate: ag.vigenciaConvenio,
                                status: AlertStatus.ATIVO,
                                municipalityId: ag.municipalityId,
                            });
                        }
                    }
                }

                // B. Cláusula Suspensiva (60 dias)
                if (ag.dataClausulaSuspensiva) {
                    const dataSusp = parseBrazilianDate(ag.dataClausulaSuspensiva);
                    if (dataSusp) {
                        const diffDays = Math.ceil((dataSusp.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
                        if (diffDays > 0 && diffDays <= 60) {
                            novosAlertas.push({
                                id: crypto.randomUUID(),
                                entityType: 'AGREEMENT',
                                entityId: ag.id,
                                alertType: 'SUSPENSIVA_60D',
                                title: `Cláusula Suspensiva (60 dias): ${ag.agreementNumber || ag.objeto.substring(0, 20)}`,
                                dueDate: ag.dataClausulaSuspensiva,
                                status: AlertStatus.ATIVO,
                                municipalityId: ag.municipalityId,
                            });
                        }
                    }
                }
            });

            // 2. Analisar Propostas (Cláusula Suspensiva)
            proposals.forEach(p => {
                if (p.dataClausulaSuspensiva) {
                    const dataSusp = parseBrazilianDate(p.dataClausulaSuspensiva);
                    if (dataSusp) {
                        const diffDays = Math.ceil((dataSusp.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
                        if (diffDays > 0 && diffDays <= 60) {
                            novosAlertas.push({
                                id: crypto.randomUUID(),
                                entityType: 'PROPOSAL',
                                entityId: p.id,
                                alertType: 'SUSPENSIVA_60D',
                                title: `Cláusula Suspensiva (60 dias): ${p.proposalNumber}`,
                                dueDate: p.dataClausulaSuspensiva,
                                status: AlertStatus.ATIVO,
                                municipalityId: p.municipalityId,
                            });
                        }
                    }
                }
            });

            if (novosAlertas.length === 0) {
                alert('Nenhum novo prazo crítico identificado.');
                return;
            }

            // 3. Salvar no Banco (Evitando Duplicidade)
            const { data: rawExistentes } = await supabase
                .from('alerts')
                .select('*')
                .eq('status', AlertStatus.ATIVO);
            const existentes = rawExistentes ? rawExistentes.map(fromDBAlert) : [];

            const alertasParaInserir = novosAlertas.filter(novo => {
                return !existentes.some(ex =>
                    ex.entityId === novo.entityId &&
                    ex.alertType === novo.alertType
                );
            });

            if (alertasParaInserir.length > 0) {
                const { error } = await supabase.from('alerts').insert(alertasParaInserir);
                if (error) throw error;
                alert(`${alertasParaInserir.length} novos alertas gerados!`);
            } else {
                alert('A rotina rodou, mas todos os alertas já estavam registrados.');
            }

            await fetchAlerts();
        } catch (err: any) {
            console.error('Erro na rotina de alertas:', err);
            alert('Falha ao processar alertas: ' + err.message);
        }
    };

    return (
        <AlertContext.Provider value={{
            alerts, fetchAlerts,
            addAlert, resolveAlert, deleteAlert,
            deleteAllAlerts, batchDeleteAlerts,
            processAlertsRoutine,
        }}>
            {children}
        </AlertContext.Provider>
    );
};

export const useAlerts = () => {
    const context = useContext(AlertContext);
    if (!context) throw new Error('useAlerts must be used within AlertProvider');
    return context;
};

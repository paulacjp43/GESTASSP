import { GmailMessage } from '../types';
import { MOCK_EMAILS } from '../mockData';

// Simulating Gmail API interaction
// In a real scenario, this would use the Google Gmail API with OAuth2 tokens

export const GmailService = {
    /**
     * Searches for emails containing the specified query (e.g. agreement number)
     * This is a mock implementation that returns mock data.
     */
    async searchEmails(query: string): Promise<GmailMessage[]> {
        console.log(`[GmailService] Searching for emails with query: "${query}"`);

        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1500));

        // Basic mock logic: check if query matches subject or snippet in mock data
        // For demo purposes, we'll return all mock emails if '123' or 'test' is in query, 
        // or if the query matches the entity ID/Number in a smarter way.
        // Here we just return MOCK_EMAILS filtered by a simple inclusion check if we had more data.

        // Returning all mock emails for demonstration if any match is found
        // In production, this would be: 
        // return axios.get('https://gmail.googleapis.com/gmail/v1/users/me/messages?q=' + query)

        return MOCK_EMAILS;
    },

    /**
     * Sincroniza e-mails para uma entidade específica
     */
    async syncForEntity(entityType: 'PROPOSAL' | 'AGREEMENT', entityId: string, searchKey: string): Promise<GmailMessage[]> {
        console.log(`[GmailService] Syncing for ${entityType} ${entityId} with key ${searchKey}`);
        return this.searchEmails(searchKey);
    }
};

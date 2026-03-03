const BACKEND_URL = 'http://localhost:3001';

/**
 * Lists Excel/Google Sheets files from the configured Drive folder
 * via the backend server which handles OAuth tokens.
 */
export const listFiles = async (folderId?: string, customQuery?: string): Promise<any[]> => {
    let url = `${BACKEND_URL}/api/drive/list`;
    const params = new URLSearchParams();
    if (folderId) params.append('folderId', folderId);
    if (customQuery) params.append('q', customQuery);

    if (params.toString()) {
        url += `?${params.toString()}`;
    }

    const response = await fetch(url);

    if (response.status === 401) {
        throw new Error('NEEDS_AUTH');
    }

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Drive List Error: ${response.status} - ${errText}`);
    }

    return response.json();
};

export const findFolder = async (folderName: string): Promise<string | null> => {
    const query = `mimeType = 'application/vnd.google-apps.folder' and name contains '${folderName}' and trashed = false`;
    const files = await listFiles(undefined, query);
    if (files && files.length > 0) {
        console.log(`[DriveService] Found folder matching "${folderName}": "${files[0].name}" (${files[0].id})`);
        return files[0].id;
    }
    return null;
};

/**
 * Downloads a file's content as ArrayBuffer via the backend proxy.
 * Pass mimeType so the backend knows whether to export Google Sheets or download directly.
 */
export const getFileContent = async (fileId: string, mimeType?: string): Promise<ArrayBuffer> => {
    const params = mimeType ? `?mimeType=${encodeURIComponent(mimeType)}` : '';
    const response = await fetch(`${BACKEND_URL}/api/drive/download/${fileId}${params}`);

    if (response.status === 401) {
        throw new Error('NEEDS_AUTH');
    }

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Download Error: ${response.status} - ${errText}`);
    }

    return response.arrayBuffer();
};

/**
 * Calls the backend to generate an official letter PDF from a template.
 */
export const generateOfficialOficio = async (dados: any): Promise<any> => {
    const response = await fetch(`${BACKEND_URL}/api/oficios/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados),
    });

    if (response.status === 401) {
        throw new Error('NEEDS_AUTH');
    }

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Generation Error: ${response.status} - ${errText}`);
    }

    return response.json();
};

/**
 * Force logout/clear tokens on both Backend and Client
 */
export const disconnectGoogle = async (): Promise<void> => {
    const response = await fetch(`${BACKEND_URL}/api/auth/clear`, { method: 'POST' });
    if (!response.ok) {
        throw new Error('Falha ao desconectar Google Drive');
    }
};

/**
 * Redirects the user to the backend Google OAuth flow.
 */
export const startGoogleAuth = async (): Promise<void> => {
    const response = await fetch(`${BACKEND_URL}/api/auth/google`);
    const data = await response.json();
    if (data.url) {
        window.location.href = data.url;
    } else {
        throw new Error('Failed to get Google Auth URL');
    }
};

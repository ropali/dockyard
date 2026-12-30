export { copyToClipboard } from "./clipboard";

export const formatSize = (size: number): string => {
    const sizeInMB = size / 1024 / 1024;
    return sizeInMB.toFixed(2) + ' MB';
};

export const formatDate = (timestamp: number): string => {
    return new Date(timestamp * 1000).toLocaleString();
};

export const formatDockerDate = (value: string | number): string => {
    const timestamp = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(timestamp) || timestamp <= 0) {
        return String(value || '');
    }
    return new Date(timestamp * 1000).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
};

export function capitalizeFirstLetter(str: string): string {
    return str[0].toUpperCase() + str.slice(1);
}

export function escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
        const entities: Record<string, string> = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        };
        return entities[character];
    });
}
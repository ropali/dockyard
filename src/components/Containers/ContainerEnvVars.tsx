import React, { useEffect, useState, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {Check, Copy} from 'lucide-react';
import { useContainers } from '../../state/ContainerContext';
import {SearchField} from '../ui';

interface EnvVars {
    [key: string]: string
}

interface ContainerInfo {
    Config?: {
        Env?: string[];
    };
    Id?: string;
}

const ContainerEnvVars = () => {
    const { selectedContainer } = useContainers();
    const [envVars, setEnvVars] = useState<EnvVars>({});
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const getInfo = async () => {
        if (!selectedContainer) return;

        try {
            setIsLoading(true);
            setError(null);
            const info = await invoke<ContainerInfo>('fetch_container_info', { cId: selectedContainer.Id });
            const envVars = info?.Config?.Env ?? [];

            const envObj: EnvVars = {};
            envVars.forEach((envVar) => {
                const [key, value] = envVar.split('=');
                envObj[key] = value;
            });

            setEnvVars(envObj);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch container info');
            console.error('Error fetching container info:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const filteredEnvVars = useMemo(() => {
        const entries = Object.entries(envVars);
        if (!searchQuery) return entries;

        return entries.filter(([key, value]) =>
            key.toLowerCase().includes(searchQuery.toLowerCase()) ||
            value.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [envVars, searchQuery]);

    const copyToClipboard = async (text: string, key: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 2000);
        } catch (err) {
            console.error('Failed to copy to clipboard:', err);
        }
    };

    useEffect(() => {
        getInfo();
    }, [selectedContainer]);

    if (!selectedContainer) {
        return (
            <div className="flex h-full items-center justify-center py-12 text-sm text-base-content/45">
                Select a container to view environment variables.
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
                <p className="text-sm text-error">Error: {error}</p>
                <button type="button" className="btn btn-primary btn-sm h-9" onClick={getInfo}>
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col">
            <div className="mb-3 max-w-sm">
                <SearchField
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search environment variables"
                    ariaLabel="Search environment variables"
                />
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
                {isLoading ? (
                    <div className="flex h-full items-center justify-center py-12">
                        <span className="loading loading-spinner loading-md text-primary"></span>
                    </div>
                ) : filteredEnvVars.length === 0 ? (
                    <div className="flex h-full items-center justify-center py-12 text-sm text-base-content/45">
                        {searchQuery ? 'No matching environment variables found.' : 'No environment variables.'}
                    </div>
                ) : (
                    <table className="data-table table-fixed">
                        <thead>
                            <tr>
                                <th className="w-[34%]">Variable</th>
                                <th>Value</th>
                                <th className="w-24">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredEnvVars.map(([key, value]) => (
                                <tr key={key}>
                                    <td className="truncate font-mono font-medium text-base-content" title={key}>{key}</td>
                                    <td className="truncate font-mono" title={value}>{value}</td>
                                    <td>
                                        <button
                                            type="button"
                                            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-base-300 bg-base-100 px-2 text-[13px] text-base-content/60 transition hover:bg-base-200 hover:text-base-content"
                                            onClick={() => copyToClipboard(`${key}=${value}`, key)}
                                        >
                                            {copiedKey === key ? <Check className="size-3.5 text-success"/> : <Copy className="size-3.5"/>}
                                            {copiedKey === key ? 'Copied' : 'Copy'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default ContainerEnvVars;

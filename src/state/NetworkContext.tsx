import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';

import { Network } from '../models/Network';
import { DOCKER_HOST_CHANGED_EVENT } from '../constants';


interface NetworkContextType {
    networks: Network[];
    loadNetworks: () => Promise<void>;
    selectedNetwork: Network | null;
    setSelectedNetwork: (network: Network | null) => void;
}

const NetworksContext = createContext<NetworkContextType | null>(null);

export function NetworksProvider({ children }: { children: React.ReactNode }): JSX.Element {
    const [networks, setNetworks] = useState<Network[]>([]);
    const [selectedNetwork, setSelectedNetwork] = useState<Network | null>(null);

    const loadNetworks = useCallback(async (): Promise<void> => {
        const networkData = await invoke<any[]>('list_networks');
        const networkInstances = networkData.map(data => new Network(data));
        setNetworks(networkInstances);
    }, []);

    useEffect(() => {
        const handleDockerHostChanged = () => {
            setNetworks([]);
            setSelectedNetwork(null);
        };
        window.addEventListener(DOCKER_HOST_CHANGED_EVENT, handleDockerHostChanged);
        return () => window.removeEventListener(DOCKER_HOST_CHANGED_EVENT, handleDockerHostChanged);
    }, []);

    return (
        <NetworksContext.Provider value={{ networks, loadNetworks, selectedNetwork, setSelectedNetwork }}>
            {children}
        </NetworksContext.Provider>
    );
}

const useNetworks = (): NetworkContextType => {
    const context = useContext(NetworksContext);
    if (!context) {
        throw new Error('useNetworks must be used within a NetworksProvider');
    }
    return context;
}

export { useNetworks };
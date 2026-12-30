import React, { useState, useEffect } from "react";
import {Network as NetworkIcon} from "lucide-react";

import { useNetworks } from "../../state/NetworkContext";
import NetworkTopBar from "./NetworkTopBar";
import NetworkCard from "./NetworkCard";
import {PaneTitle} from "../ui";
import LogoScreen from "../LogoScreen";


export default function NetworkList() {
    const { networks, loadNetworks, setSelectedNetwork, selectedNetwork } = useNetworks();
    const [searchQuery, setSearchQuery] = useState<string>('');

    const filteredNetworks = networks.filter(network =>
        network.Name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    useEffect(() => {
        loadNetworks();
    }, []);

    return (
        <div className="flex h-full flex-col">
            <header className="px-4 pb-3 pt-4">
                <div className="mb-3">
                    <PaneTitle title="Networks" count={networks.length} />
                </div>
                <NetworkTopBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                />
            </header>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
                {filteredNetworks.length === 0 ? (
                    <LogoScreen
                        icon={<NetworkIcon className="size-6" />}
                        message={networks.length === 0 ? 'No networks found' : 'No matching networks'}
                        hint={networks.length === 0 ? 'Create a network and it will appear here.' : 'Try a different search.'}
                    />
                ) : (
                    <div className="space-y-2">
                        {filteredNetworks.map(network => (
                            <NetworkCard
                                key={network.Name}
                                network={network}
                                onClick={() => setSelectedNetwork(network)}
                                isSelected={selectedNetwork != null && selectedNetwork.Name === network.Name}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

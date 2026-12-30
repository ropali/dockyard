import React, {useCallback, useEffect, useState} from "react";
import {Copy, Network as NetworkIcon} from "lucide-react";
import LogoScreen from "../LogoScreen";
import {copyToClipboard} from "../../utils";
import {useNetworks} from "../../state/NetworkContext";
import {invoke} from "@tauri-apps/api/core";
import JSONSyntaxHighlighter from "../JSONSyntaxHighlighter";


interface NetworkDetailsProps {

}

export default function NetworkDetails(_: NetworkDetailsProps) {
    const {selectedNetwork} = useNetworks();
    const [details, setDetails] = useState<unknown>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const inspectNetwork = useCallback(() => {
        if (!selectedNetwork) return;
        setIsLoading(true);
        setError(null);
        invoke('inspect_network', {name: selectedNetwork.Name})
            .then((info) => {
                setDetails(info);
            })
            .catch((err) => {
                setError(err instanceof Error ? err.message : String(err));
            })
            .finally(() => {
                setIsLoading(false);
            });
    }, [selectedNetwork]);

    useEffect(() => {
        inspectNetwork();
    }, [inspectNetwork]);


    if (selectedNetwork == null) {
        return (
            <LogoScreen
                icon={<NetworkIcon className="size-7"/>}
                message="Select a network"
                hint="Choose a network from the list to inspect its configuration."
            />
        );
    }

    const renderContent = () => {
        if (isLoading) {
            return (
                <div className="flex h-full items-center justify-center py-12">
                    <span className="loading loading-spinner loading-md text-primary"></span>
                </div>
            );
        }
        if (error) {
            return (
                <div className="flex h-full flex-col items-center justify-center gap-3 py-12 text-center">
                    <p className="text-sm text-error">Could not inspect network: {error}</p>
                    <button type="button" className="btn btn-primary btn-sm h-9" onClick={inspectNetwork}>
                        Retry
                    </button>
                </div>
            );
        }
        return <JSONSyntaxHighlighter id="json-pretty" json={details as string}></JSONSyntaxHighlighter>;
    };

    return (
        <div className="flex h-full min-w-0 flex-col">
            <header className="px-6 pt-5">
                <div className="flex min-w-0 items-center gap-1.5">
                    <h1 className="truncate font-display text-xl font-medium tracking-tight text-base-content" title={selectedNetwork.Name}>
                        {selectedNetwork.Name}
                    </h1>
                    <button
                        type="button"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-base-content/35 transition hover:bg-base-200 hover:text-base-content"
                        onClick={() => copyToClipboard(selectedNetwork.Name)}
                        aria-label="Copy network name"
                        title="Copy name"
                    >
                        <Copy className="size-4"/>
                    </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-base-content/45">
                    <span className="inline-flex items-center gap-1 font-mono">
                        {selectedNetwork.getShortId()}
                        <button
                            type="button"
                            className="inline-flex size-5 items-center justify-center rounded text-base-content/35 transition hover:bg-base-200 hover:text-base-content"
                            onClick={() => copyToClipboard(selectedNetwork.Id)}
                            aria-label="Copy full network ID"
                            title="Copy full ID"
                        >
                            <Copy className="size-3.5"/>
                        </button>
                    </span>
                </div>
                <div className="mt-4 border-b border-base-300" />
            </header>
            <div className="pane-body pt-5">
                {renderContent()}
            </div>
        </div>
    );
}

import React, { useState } from "react";
import { useVolumes } from "../../state/VolumesContext"
import { Copy, Database } from "lucide-react";
import LogoScreen from "../LogoScreen";
import { copyToClipboard } from "../../utils";
import VolumeAttachedContainers from "./VolumeAttachedContainers";
import JSONSyntaxHighlighter from "../JSONSyntaxHighlighter";
import {TabBar} from "../ui";

type VolumeTab = 'INSPECT' | 'CONTAINERS';

function formatCreatedAt(value?: string) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function VolumeDetails() {
    const { selectedVolume } = useVolumes();
    const [activeTab, setActiveTab] = useState<VolumeTab>('INSPECT');

    if (selectedVolume == null) {
        return (
            <LogoScreen
                icon={<Database className="size-7" />}
                message="Select a volume"
                hint="Choose a volume from the list to inspect its configuration and attached containers."
            />
        );
    }

    const renderContent = () => {
        switch (activeTab) {
            case 'INSPECT':
                // @ts-ignore
                return <JSONSyntaxHighlighter id="json-pretty" json={selectedVolume}></JSONSyntaxHighlighter>;

            case 'CONTAINERS':
                return <VolumeAttachedContainers />;
            default:
                return null;
        }
    };

    return (
        <div className="flex h-full min-w-0 flex-col">
            <header className="px-6 pt-5">
                <div className="flex min-w-0 items-center gap-1.5">
                    <h1 className="truncate font-display text-xl font-medium tracking-tight text-base-content" title={selectedVolume.Name}>
                        {selectedVolume.Name}
                    </h1>
                    <button
                        type="button"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-base-content/35 transition hover:bg-base-200 hover:text-base-content"
                        onClick={() => copyToClipboard(selectedVolume.Name)}
                        aria-label="Copy volume name"
                        title="Copy name"
                    >
                        <Copy className="size-4" />
                    </button>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-base-content/45">
                    <span>Driver {selectedVolume.Driver || '—'}</span>
                    <span>Scope {selectedVolume.Scope || '—'}</span>
                    <span>Created {formatCreatedAt(selectedVolume.CreatedAt)}</span>
                </div>

                <div className="mt-4 -mx-6 px-6">
                    <TabBar
                        tabs={[
                            {id: 'INSPECT', label: 'Inspect'},
                            {id: 'CONTAINERS', label: 'Containers'},
                        ]}
                        active={activeTab}
                        onChange={setActiveTab}
                    />
                </div>
            </header>
            <div className="pane-body pt-5">
                {renderContent()}
            </div>
        </div>
    );
}

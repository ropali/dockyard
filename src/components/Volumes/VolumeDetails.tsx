import React, { useState } from "react";
import { useVolumes } from "../../state/VolumesContext"
import { Copy } from "lucide-react";
import LogoScreen from "../LogoScreen";
import { copyToClipboard } from "../../utils";
import VolumeAttachedContainers from "./VolumeAttachedContainers";
import JSONSyntaxHighlighter from "../JSONSyntaxHighlighter";


export default function VolumeDetails() {
    const { selectedVolume } = useVolumes();
    const [activeTab, setActiveTab] = useState('INSPECT');

    if (selectedVolume == null) {
        return <LogoScreen message={"Select a volume to see more details"} />;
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
        <div className="dark p-4 bg-base-100 shadow-xs rounded-xs h-full overflow-x-hidden flex flex-col">
            <div className="flex items-center mb-4">
                <h1 className="text-lg font-bold mr-2">{selectedVolume.Name}</h1>
                <button
                    className="hover:bg-gray-200 rounded"
                    onClick={() => copyToClipboard(selectedVolume.Name)}
                    title="Copy Name"
                >
                    <Copy className="size-4 text-base-content" />
                </button>

            </div>


            <div className="flex items-center">
                <p className="text-sm text-base-content mr-2">Created At: {selectedVolume.CreatedAt}</p>

            </div>
            <div className="flex items-center mb-4">
                <p className="text-sm text-base-content mr-2">Driver: {selectedVolume.Driver}</p>

            </div>

            <div className="flex mb-4">
                {/* <div className="tooltip tooltip-bottom" data-tip="Delete">
                    <button className="btn btn-square btn-sm btn-error mr-3" onClick={() => {}}>
                        <Trash2 className="size-5" />
                    </button>
                </div> */}
            </div>
            <div className="flex mb-4 border-b border-base-300">
                <button className={`mr-4 pb-2 ${activeTab === 'INSPECT' ? 'border-b-2 border-base-content' : ''}`}
                    onClick={() => setActiveTab('INSPECT')}>INSPECT
                </button>
                <button className={`mr-4 pb-2 ${activeTab === 'CONTAINERS' ? 'border-b-2 border-base-content' : ''}`}
                    onClick={() => setActiveTab('CONTAINERS')}>CONTAINERS
                </button>

            </div>
            <div className="flex-1 overflow-auto  p-2 rounded">
                {renderContent()}
            </div>

        </div>
    );
}
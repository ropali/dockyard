import React, { useState, useEffect } from "react";
import {Database} from "lucide-react";
import {useVolumes} from "../../state/VolumesContext"
import VolumesTopBar from "./VolumesTopBar";
import VolumeCard from "./VolumeCard";
import {PaneTitle} from "../ui";
import LogoScreen from "../LogoScreen";


export default function VolumesList() {
    const { volumes, loadVolumes, setSelectedVolume, selectedVolume } = useVolumes();
    const [searchQuery, setSearchQuery] = useState('');

    const filteredVolumes = Array.isArray(volumes) ? volumes.filter(volume =>
        volume.Name.toLowerCase().includes(searchQuery.toLowerCase())
    ) : [];

    useEffect(() => {
        loadVolumes();
    }, []);

    return (
        <div className="flex h-full flex-col">
            <header className="px-4 pb-3 pt-4">
                <div className="mb-3">
                    <PaneTitle title="Volumes" count={volumes.length} />
                </div>
                <VolumesTopBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                />
            </header>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
                {filteredVolumes.length === 0 ? (
                    <LogoScreen
                        icon={<Database className="size-6" />}
                        message={volumes.length === 0 ? 'No volumes found' : 'No matching volumes'}
                        hint={volumes.length === 0 ? 'Create a volume and it will appear here.' : 'Try a different search.'}
                    />
                ) : (
                    <div className="space-y-2">
                        {filteredVolumes.map(volume => (
                            <VolumeCard
                                key={volume.Name}
                                volume={volume}
                                onClick={() => setSelectedVolume(volume)}
                                isSelected={selectedVolume != null && selectedVolume.Name === volume.Name}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

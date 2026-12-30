import React from 'react';
import {Docker} from "../../types/docker";
import {ChevronRight} from "lucide-react";

function VolumeCard({volume, onClick, isSelected}: {
    volume: Docker.Volume,
    onClick: () => void,
    isSelected: boolean
}) {
    return (
        <div
            className={`bg-base-100 shadow-xs rounded-md p-4 mb-4 cursor-pointer hover:bg-base-200 transition-colors duration-200 relative
                ${isSelected ? 'border-l-4 border-base-content' : ''}`}
            onClick={onClick}
        >
            <h2 className="text-sm font-semibold mb-1 truncate pr-6">{volume.Name}</h2>
            <div className="text-xs  space-y-0.5">
                <p><span className="font-medium">Scope:</span> {volume.Scope}</p>
            </div>
            <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                <ChevronRight className="size-5" />
            </div>
        </div>
    );
}

export default VolumeCard;
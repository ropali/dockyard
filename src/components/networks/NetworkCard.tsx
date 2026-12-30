import React, { FC } from 'react';
import { Network } from '../../models/Network';
import { ChevronRight } from 'lucide-react';

interface NetworkCardProps {
    network: Network;
    onClick: () => void;
    isSelected: boolean;
}

const NetworkCard: FC<NetworkCardProps> = ({ network, onClick, isSelected }) => {
    return (
        <button
            type="button"
            className="list-card group p-3.5"
            data-selected={isSelected}
            aria-pressed={isSelected}
            onClick={onClick}
        >
            <div className="pr-5">
                <h2 className="truncate text-sm font-medium text-base-content" title={network.Name}>{network.Name}</h2>
                <div className="mt-1.5 flex items-center gap-3 text-[13px] text-base-content/45">
                    <span className="font-mono">{network?.getShortId()}</span>
                </div>
            </div>
            <ChevronRight
                className={`absolute right-3 top-1/2 size-4 -translate-y-1/2 transition-colors ${
                    isSelected ? 'text-primary' : 'text-base-content/25 group-hover:text-base-content/60'
                }`}
            />
        </button>
    );
};

export default NetworkCard;

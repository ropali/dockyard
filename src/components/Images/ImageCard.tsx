import React, {FC} from 'react';
import {formatDockerDate, formatSize} from "../../utils";
import type {Docker} from "../../types/docker";
import {ChevronRight} from "lucide-react";

interface ImageCardProps {
    image: Docker.Image;
    onClick: () => void;
    isSelected: boolean;
}

const ImageCard: FC<ImageCardProps> = ({image, onClick, isSelected}) => {
    const repoTag = image.RepoTags?.[0] || image.Id.replace('sha256:', '').slice(0, 12);

    return (
        <button
            type="button"
            className="list-card group"
            data-selected={isSelected}
            aria-pressed={isSelected}
            onClick={onClick}
        >
            <div className="pr-5">
                <h2 className="truncate text-sm font-medium text-base-content" title={repoTag}>
                    {repoTag}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-base-content/45">
                    <span className="font-mono">{image.getShortId()}</span>
                    <span>{formatSize(image.Size)}</span>
                    <span className="truncate">{formatDockerDate(image.Created)}</span>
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

export default ImageCard;

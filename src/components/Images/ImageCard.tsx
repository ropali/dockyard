import React, {FC} from 'react';
import {formatDockerDate, formatSize} from "../../utils";
import type {Docker} from "../../types/docker";
import {ChevronRight} from "lucide-react";
import {SelectionCheckbox, TagChips} from "../ui";

interface ImageCardProps {
    image: Docker.Image;
    onClick: () => void;
    isSelected: boolean;
    selectionMode?: boolean;
    isChecked?: boolean;
    onToggleCheck?: () => void;
    disabled?: boolean;
}

const ImageCard: FC<ImageCardProps> = ({
    image,
    onClick,
    isSelected,
    selectionMode = false,
    isChecked = false,
    onToggleCheck,
    disabled = false,
}) => {
    const repoTags = image.RepoTags ?? [];
    const repoTag = repoTags[0] || image.Id.replace('sha256:', '').slice(0, 12);
    const extraTags = repoTags.slice(1);
    const highlighted = selectionMode ? isChecked : isSelected;

    const handleClick = () => {
        if (selectionMode) {
            onToggleCheck?.();
        } else {
            onClick();
        }
    };

    return (
        <button
            type="button"
            className="list-card group disabled:cursor-not-allowed disabled:opacity-60"
            data-selected={highlighted}
            aria-pressed={selectionMode ? undefined : isSelected}
            role={selectionMode ? 'checkbox' : undefined}
            aria-checked={selectionMode ? isChecked : undefined}
            onClick={handleClick}
            disabled={disabled}
        >
            <div className={`flex items-start gap-3 ${selectionMode ? 'pr-0' : 'pr-5'}`}>
                {selectionMode && <SelectionCheckbox checked={isChecked} />}
                <div className="min-w-0 flex-1">
                    <h2 className="truncate text-sm font-medium text-base-content" title={repoTag}>
                        {repoTag}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-base-content/45">
                        <span className="font-mono">{image.getShortId()}</span>
                        <span>{formatSize(image.Size)}</span>
                        <span className="truncate">{formatDockerDate(image.Created)}</span>
                    </div>
                    <TagChips tags={extraTags} />
                </div>
            </div>
            {!selectionMode && (
                <ChevronRight
                    className={`absolute right-3 top-1/2 size-4 -translate-y-1/2 transition-colors ${
                        isSelected ? 'text-primary' : 'text-base-content/25 group-hover:text-base-content/60'
                    }`}
                />
            )}
        </button>
    );
};

export default ImageCard;

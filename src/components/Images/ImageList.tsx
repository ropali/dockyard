import React, {useEffect, useMemo, useState} from 'react';
import {Layers, Tag} from 'lucide-react';
import {invoke} from '@tauri-apps/api/core';

import {useImages} from '../../state/ImagesContext';
import ImagesTopBar from './ImagesTopBar';
import ImageCard from './ImageCard';
import ImageTagDialog, {type ImageTagDialogImage, type ImageTagTarget} from './ImageTagDialog';
import {PaneTitle, SelectionBar, SelectionFooter, SelectionToggle} from '../ui';
import LogoScreen from '../LogoScreen';
import toast from '../../utils/toast';

function summarizeFailure(reason: unknown): string {
    const message = reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : String(reason);
    return message.length > 140 ? `${message.slice(0, 137)}...` : message;
}

function getImageReferenceInfo(image: {Id: string; RepoTags?: string[] | null; getShortId?: () => string}): ImageTagDialogImage {
    const repoTags = image.RepoTags ?? [];
    const primary = repoTags[0];

    if (!primary || primary === '<none>:<none>') {
        const shortName = image.getShortId
            ? image.getShortId()
            : image.Id.replace('sha256:', '').slice(0, 12);
        return {id: image.Id, name: shortName, repo: null, tag: null};
    }

    const lastSlash = primary.lastIndexOf('/');
    const lastColon = primary.lastIndexOf(':');
    const hasTag = lastColon > lastSlash;

    return {
        id: image.Id,
        name: primary,
        repo: hasTag ? primary.slice(0, lastColon) : primary,
        tag: hasTag ? primary.slice(lastColon + 1) : null,
    };
}

function ImagesList() {
    const {images, loadImages, setSelectedImage, selectedImage} = useImages();
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [isSelectionMode, setIsSelectionMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isTagDialogOpen, setIsTagDialogOpen] = useState(false);

    const filteredImages = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();

        return images.filter((image) => {
            const repoTags = image.RepoTags ?? [];
            if (query === '') {
                return true;
            }
            return repoTags.some((tag) => tag.toLowerCase().includes(query)) ||
                image.Id.toLowerCase().includes(query);
        });
    }, [images, searchQuery]);

    const selectedImages = useMemo(
        () => images.filter((image) => selectedIds.has(image.Id)),
        [images, selectedIds],
    );
    const selectedCount = selectedImages.length;
    const allVisibleSelected =
        filteredImages.length > 0 &&
        filteredImages.every((image) => selectedIds.has(image.Id));

    const selectedTagImages = useMemo(
        () => selectedImages.map((image) => getImageReferenceInfo(image)),
        [selectedImages],
    );

    useEffect(() => {
        loadImages();
    }, [loadImages]);

    useEffect(() => {
        setSelectedIds((previous) => {
            if (previous.size === 0) {
                return previous;
            }

            const validIds = new Set(images.map((image) => image.Id));
            let changed = false;
            const next = new Set<string>();

            previous.forEach((id) => {
                if (validIds.has(id)) {
                    next.add(id);
                } else {
                    changed = true;
                }
            });

            return changed ? next : previous;
        });
    }, [images]);

    const toggleSelectionMode = () => {
        setIsSelectionMode((previous) => !previous);
        setSelectedIds(new Set());
    };

    const toggleImageSelection = (id: string) => {
        setSelectedIds((previous) => {
            const next = new Set(previous);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const toggleVisibleSelection = () => {
        setSelectedIds((previous) => {
            const next = new Set(previous);
            if (allVisibleSelected) {
                filteredImages.forEach((image) => next.delete(image.Id));
            } else {
                filteredImages.forEach((image) => next.add(image.Id));
            }
            return next;
        });
    };

    const handleTagImages = async (targets: ImageTagTarget[]) => {
        if (targets.length === 0) {
            return;
        }

        const settled = await Promise.allSettled(
            targets.map((target) =>
                invoke('tag_image', {
                    imageName: target.imageId,
                    repo: target.repo,
                    tag: target.tag,
                }),
            ),
        );

        const failures: string[] = [];
        let successCount = 0;

        settled.forEach((outcome, index) => {
            if (outcome.status === 'fulfilled') {
                successCount += 1;
            } else {
                failures.push(`${targets[index].displayName}: ${summarizeFailure(outcome.reason)}`);
            }
        });

        await loadImages();

        if (successCount > 0) {
            const singleTarget =
                targets.length === 1 ? ` as ${targets[0].repo}:${targets[0].tag}` : '';
            toast.success(
                `Tagged ${successCount} image${successCount === 1 ? '' : 's'}${singleTarget}.`,
            );
        }

        if (failures.length > 0) {
            if (successCount === 0) {
                throw new Error(
                    failures.length === 1
                        ? failures[0]
                        : `${failures.length} images failed to tag. ${failures[0]}`,
                );
            }

            toast.error(`${failures.length} of ${targets.length} images failed: ${failures[0]}`, 6000);
        }
    };

    return (
        <div className="flex h-full flex-col">
            <header className="px-4 pb-3 pt-4">
                <div className="mb-3">
                    <PaneTitle
                        title="Images"
                        count={images.length}
                        action={
                            <SelectionToggle
                                active={isSelectionMode}
                                onClick={toggleSelectionMode}
                                disabled={!isSelectionMode && images.length === 0}
                            />
                        }
                    />
                </div>
                <ImagesTopBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                />
                {isSelectionMode && (
                    <div className="mt-2">
                        <SelectionBar
                            selectedCount={selectedCount}
                            allSelected={allVisibleSelected}
                            onToggleAll={toggleVisibleSelection}
                            onClear={() => setSelectedIds(new Set())}
                        />
                    </div>
                )}
            </header>
            <div className="flex-1 overflow-y-auto px-3 pb-3">
                {filteredImages.length === 0 ? (
                    <LogoScreen
                        icon={<Layers className="size-6" />}
                        message={images.length === 0 ? 'No images found' : 'No matching images'}
                        hint={images.length === 0 ? 'Pull an image and it will appear here.' : 'Try a different search.'}
                    />
                ) : (
                    <div className="space-y-2">
                        {filteredImages.map((image) => (
                            <ImageCard
                                key={image.Id}
                                image={image}
                                onClick={() => setSelectedImage(image)}
                                isSelected={selectedImage?.Id === image.Id}
                                selectionMode={isSelectionMode}
                                isChecked={selectedIds.has(image.Id)}
                                onToggleCheck={() => toggleImageSelection(image.Id)}
                            />
                        ))}
                    </div>
                )}
            </div>
            {isSelectionMode && (
                <SelectionFooter>
                    <button
                        type="button"
                        className="btn btn-primary btn-sm h-9 min-w-0 flex-1 gap-2"
                        disabled={selectedCount === 0}
                        onClick={() => setIsTagDialogOpen(true)}
                    >
                        <Tag className="size-4" />
                        Tag{selectedCount > 0 ? ` (${selectedCount})` : ''}
                    </button>
                </SelectionFooter>
            )}
            <ImageTagDialog
                open={isTagDialogOpen}
                images={selectedTagImages}
                onClose={() => setIsTagDialogOpen(false)}
                onSubmit={handleTagImages}
            />
        </div>
    );
}

export default ImagesList;

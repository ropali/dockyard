import React, {useEffect, useMemo, useState} from 'react';
import {Tag, X} from 'lucide-react';

export interface ImageTagDialogImage {
    id: string;
    name: string;
    repo: string | null;
    tag: string | null;
}

export interface ImageTagTarget {
    imageId: string;
    displayName: string;
    repo: string;
    tag: string;
}

interface ImageTagDialogProps {
    open: boolean;
    images: ImageTagDialogImage[];
    onClose: () => void;
    onSubmit: (targets: ImageTagTarget[]) => Promise<void>;
}

const TAG_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/;

function validateRepository(repo: string): string | null {
    if (!repo) {
        return 'Enter a repository name.';
    }
    if (/\s/.test(repo)) {
        return 'Repository names cannot contain spaces.';
    }
    if (repo.startsWith('/') || repo.endsWith('/') || repo.includes('//')) {
        return 'Repository name is not valid.';
    }
    if (repo.split('/').some((segment) => segment.length === 0)) {
        return 'Repository name is not valid.';
    }
    return null;
}

function validateTag(tag: string): string | null {
    if (!tag) {
        return 'Enter a tag name.';
    }
    if (!TAG_PATTERN.test(tag)) {
        return 'Tags must start with a letter, number, or "_" and may contain letters, numbers, ".", "_", and "-".';
    }
    return null;
}

export default function ImageTagDialog({open, images, onClose, onSubmit}: ImageTagDialogProps) {
    const isSingle = images.length === 1;
    const [repoValue, setRepoValue] = useState('');
    const [tagValue, setTagValue] = useState('latest');
    const [saving, setSaving] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        const single = images.length === 1 ? images[0] : null;
        setRepoValue(single?.repo ?? '');
        setTagValue(single?.tag ?? 'latest');
        setSaving(false);
        setSubmitError(null);
    }, [open]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !saving) {
                event.preventDefault();
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, saving, onClose]);

    const tagTrimmed = tagValue.trim();
    const repoTrimmed = repoValue.trim();

    const {targets, validationError, duplicateTargets} = useMemo(() => {
        const tagError = validateTag(tagTrimmed);
        if (tagError) {
            return {targets: [] as ImageTagTarget[], validationError: tagError, duplicateTargets: new Set<string>()};
        }

        if (isSingle) {
            const image = images[0];
            if (!image) {
                return {targets: [] as ImageTagTarget[], validationError: 'No image selected.', duplicateTargets: new Set<string>()};
            }

            const repoError = validateRepository(repoTrimmed);
            if (repoError) {
                return {targets: [] as ImageTagTarget[], validationError: repoError, duplicateTargets: new Set<string>()};
            }

            return {
                targets: [
                    {
                        imageId: image.id,
                        displayName: image.name,
                        repo: repoTrimmed,
                        tag: tagTrimmed,
                    },
                ],
                validationError: null,
                duplicateTargets: new Set<string>(),
            };
        }

        const nextTargets: ImageTagTarget[] = [];
        const counts = new Map<string, number>();
        const missingRepo: string[] = [];

        images.forEach((image) => {
            if (!image.repo) {
                missingRepo.push(image.name);
                return;
            }

            const targetName = `${image.repo}:${tagTrimmed}`;
            counts.set(targetName, (counts.get(targetName) ?? 0) + 1);
            nextTargets.push({
                imageId: image.id,
                displayName: image.name,
                repo: image.repo,
                tag: tagTrimmed,
            });
        });

        const duplicates = new Set(
            Array.from(counts.entries())
                .filter(([, count]) => count > 1)
                .map(([targetName]) => targetName),
        );

        if (missingRepo.length > 0) {
            return {
                targets: [],
                validationError:
                    missingRepo.length === 1
                        ? `"${missingRepo[0]}" has no repository name. Select it individually to choose a repository.`
                        : `${missingRepo.length} selected images have no repository name. Select them individually to choose a repository.`,
                duplicateTargets: duplicates,
            };
        }

        if (duplicates.size > 0) {
            return {
                targets: [],
                validationError:
                    'Some images share the same repository and would receive the same tag. Docker tags can only point to one image; choose a different tag or tag them individually.',
                duplicateTargets: duplicates,
            };
        }

        return {targets: nextTargets, validationError: null, duplicateTargets: duplicates};
    }, [images, isSingle, repoTrimmed, tagTrimmed]);

    if (!open) {
        return null;
    }

    const handleSubmit = async () => {
        if (validationError || targets.length === 0) {
            return;
        }

        setSaving(true);
        setSubmitError(null);

        try {
            await onSubmit(targets);
            onClose();
        } catch (error) {
            setSubmitError(error instanceof Error ? error.message : String(error));
        } finally {
            setSaving(false);
        }
    };

    const previewTag = tagTrimmed || 'tag';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onMouseDown={() => {
                if (!saving) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="image-tag-dialog-title"
                className="w-full max-w-md rounded-xl border border-base-300 bg-base-100 p-5 shadow-2xl"
                onMouseDown={(event) => event.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h2
                            id="image-tag-dialog-title"
                            className="font-display text-xl font-medium tracking-tight text-base-content"
                        >
                            {isSingle ? 'Tag image' : `Tag ${images.length} images`}
                        </h2>
                        <p className="mt-1 text-[13px] leading-5 text-base-content/50">
                            {isSingle
                                ? 'Add a new Docker repository tag to this image. Existing tags are kept.'
                                : 'Add a tag to each selected image using its existing repository name. Existing tags are kept.'}
                        </p>
                    </div>
                    <button
                        type="button"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-base-content/40 transition hover:bg-base-200 hover:text-base-content disabled:pointer-events-none disabled:opacity-40"
                        aria-label="Close tag dialog"
                        onClick={onClose}
                        disabled={saving}
                    >
                        <X className="size-4" />
                    </button>
                </div>

                <div className="mt-5 space-y-4">
                    {isSingle ? (
                        <>
                            <div className="rounded-lg border border-base-300 bg-base-200/50 px-3 py-2">
                                <p className="text-[12px] text-base-content/45">Image</p>
                                <p
                                    className="mt-0.5 truncate font-mono text-[13px] text-base-content"
                                    title={images[0]?.name}
                                >
                                    {images[0]?.name}
                                </p>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                                <label className="block min-w-0">
                                    <span className="text-[13px] font-medium text-base-content/60">Repository</span>
                                    <input
                                        autoFocus
                                        type="text"
                                        value={repoValue}
                                        onChange={(event) => setRepoValue(event.target.value)}
                                        placeholder="e.g. myuser/myimage"
                                        aria-label="Repository"
                                        className="input mt-1.5 h-9 w-full rounded-lg border-base-300 bg-base-100 font-mono text-[13px]"
                                    />
                                </label>
                                <label className="block w-full sm:w-36">
                                    <span className="text-[13px] font-medium text-base-content/60">Tag</span>
                                    <input
                                        type="text"
                                        value={tagValue}
                                        onChange={(event) => setTagValue(event.target.value)}
                                        placeholder="latest"
                                        aria-label="Tag"
                                        className="input mt-1.5 h-9 w-full rounded-lg border-base-300 bg-base-100 font-mono text-[13px]"
                                    />
                                </label>
                            </div>
                            {!validationError && (
                                <p className="text-[13px] text-base-content/50">
                                    New tag:{' '}
                                    <span className="font-mono text-base-content/80">
                                        {repoTrimmed || 'repository'}:{previewTag}
                                    </span>
                                </p>
                            )}
                        </>
                    ) : (
                        <>
                            <label className="block">
                                <span className="text-[13px] font-medium text-base-content/60">Tag to add</span>
                                <input
                                    autoFocus
                                    type="text"
                                    value={tagValue}
                                    onChange={(event) => setTagValue(event.target.value)}
                                    placeholder="e.g. production or v1.2"
                                    aria-label="Tag to add"
                                    className="input mt-1.5 h-9 w-full rounded-lg border-base-300 bg-base-100 font-mono text-[13px]"
                                />
                            </label>
                            <div>
                                <p className="text-[13px] font-medium text-base-content/60">
                                    {images.length} selected images
                                </p>
                                <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto rounded-lg border border-base-300 bg-base-200/50 p-2.5">
                                    {images.map((image) => {
                                        const targetName = image.repo ? `${image.repo}:${previewTag}` : null;
                                        const isDuplicate = targetName ? duplicateTargets.has(targetName) : false;

                                        return (
                                            <li key={image.id} className="min-w-0">
                                                <p
                                                    className="truncate font-mono text-[12px] text-base-content/45"
                                                    title={image.name}
                                                >
                                                    {image.name}
                                                </p>
                                                <p
                                                    className={`mt-0.5 truncate font-mono text-[12px] ${
                                                        !targetName || isDuplicate
                                                            ? 'text-error'
                                                            : 'text-base-content/75'
                                                    }`}
                                                    title={targetName ?? undefined}
                                                >
                                                    {targetName ? `→ ${targetName}` : '→ No repository name'}
                                                </p>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        </>
                    )}
                </div>

                {(submitError || validationError) && (
                    <p className="mt-4 text-[13px] leading-5 text-error">{submitError ?? validationError}</p>
                )}

                <div className="mt-6 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        className="btn btn-sm h-9 border-base-300 bg-base-100 px-4 text-base-content hover:bg-base-200"
                        onClick={onClose}
                        disabled={saving}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="btn btn-primary btn-sm h-9 gap-2 px-4"
                        onClick={handleSubmit}
                        disabled={Boolean(validationError) || targets.length === 0 || saving}
                    >
                        {saving ? (
                            <span className="loading loading-spinner loading-xs" />
                        ) : (
                            <Tag className="size-3.5" />
                        )}
                        {isSingle ? 'Add tag' : `Tag ${images.length} images`}
                    </button>
                </div>
            </div>
        </div>
    );
}

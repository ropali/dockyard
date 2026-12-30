import React, {useEffect, useState} from 'react';
import {useImages} from '../../state/ImagesContext'
import {invoke} from '@tauri-apps/api/core';
import toast from '../../utils/toast';
import {ImageHistory as ImageHistoryModel} from '../../models/Image';


interface ImageHistoryProps {}

const ImageHistory: React.FC<ImageHistoryProps> = () => {

    const { selectedImage } = useImages();

    const [history, setHistory] = useState<Array<ImageHistoryModel>>([])
    const [isLoading, setIsLoading] = useState(false);

    const getHistory = () => {
        if (selectedImage) {
            setIsLoading(true);
            invoke<Array<Record<any, any>>>('image_history', {name: selectedImage.RepoTags[0]})
                .then((history: Array<Record<any, any>>) => {
                    const parsedHistory = (history as Array<any>).map(item => {
                        return new ImageHistoryModel({...item});
                    });
                    setHistory(parsedHistory);
                })
                .catch((error) => {
                    toast.error("Failed to fetch image history.");
                    console.error("Error fetching image history:", error);
                })
                .finally(() => {
                    setIsLoading(false);
                });
        }
    };


    useEffect(() => {
        getHistory()

    }, [selectedImage])

    if (isLoading) {
        return (
            <div className="flex h-full items-center justify-center py-12">
                <span className="loading loading-spinner loading-md text-primary"></span>
            </div>
        );
    }

    if (history.length === 0) {
        return (
            <div className="flex h-full items-center justify-center py-12 text-sm text-base-content/45">
                No image history available.
            </div>
        );
    }

    return (
        <div className="overflow-x-auto h-full">
            <table className="data-table table-fixed">
                <thead>
                    <tr>
                        <th className="w-10">#</th>
                        <th className="w-[104px]">Created</th>
                        <th>Created by</th>
                        <th className="w-[84px] text-right">Size</th>
                        <th className="w-[22%]">Tags</th>
                    </tr>
                </thead>
                <tbody>
                    {history.map((layer, idx) => (
                        <tr key={idx + 1}>
                            <td className="text-base-content/45">{idx + 1}</td>
                            <td className="whitespace-nowrap">{layer?.getCreatedDate()}</td>
                            <td className="truncate font-mono" title={layer.CreatedBy}>
                                {layer.CreatedBy || 'N/A'}
                            </td>
                            <td className="whitespace-nowrap text-right font-mono">{layer?.getFormattedSize()}</td>
                            <td className="truncate" title={layer.Tags?.join(', ')}>
                                {layer.Tags && layer.Tags.length > 0 ? (
                                    <div className="flex flex-wrap gap-1">
                                        {layer.Tags.map((tag, i) => (
                                            <span key={i} className="max-w-full truncate rounded-md border border-base-300 bg-base-200 px-1.5 py-0.5 text-[13px] text-base-content/70">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <span className="text-base-content/35">N/A</span>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default ImageHistory;

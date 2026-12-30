import React, { useState, useEffect } from 'react';
import {Layers} from 'lucide-react';

import { useImages } from '../../state/ImagesContext';
import ImagesTopBar from './ImagesTopBar';
import ImageCard from './ImageCard';
import { PaneTitle } from '../ui';
import LogoScreen from '../LogoScreen';


function ImagesList() {

    const { images, loadImages, setSelectedImage, selectedImage } = useImages();

    const [searchQuery, setSearchQuery] = useState<string>('');

    const filteredImages = images.filter(image => {
        const repoTag = image.RepoTags?.[0] ?? image.Id;
        return repoTag.toLowerCase().includes(searchQuery.toLowerCase());
    });



    useEffect(() => {

        loadImages();

    }, [])



    return (
        <div className="flex h-full flex-col">
            <header className="px-4 pb-3 pt-4">
                <div className="mb-3">
                    <PaneTitle title="Images" count={images.length} />
                </div>
                <ImagesTopBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                />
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
                        {filteredImages.map(image => (
                            <ImageCard
                                key={image.Id}
                                image={image}
                                onClick={() => setSelectedImage(image)}
                                isSelected={selectedImage?.Id === image.Id}
                            />
                        ))}
                    </div>
                )}
            </div>

        </div>
    )
}

export default ImagesList;

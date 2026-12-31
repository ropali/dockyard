// @ts-ignore
import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Image } from '../models/Image';
import { DOCKER_HOST_CHANGED_EVENT } from '../constants';

interface ImageContextType {
  images: Image[];
  selectedImage: Image | null;
  loadImages: () => Promise<void>;
  setSelectedImage: (image: Image | null) => void;
}

const ImagesContext = createContext<ImageContextType | null>(null);

export function ImagesProvider({ children }: { children: React.ReactNode }): JSX.Element {
  const [images, setImages] = useState<Image[]>([]);
  const [selectedImage, setSelectedImage] = useState<Image | null>(null);

  const loadImages = useCallback(async () => {
    const data = await invoke<Image[]>('list_images');
    const mappedImages = data.map((image) => new Image(image));
    setImages(mappedImages);
    setSelectedImage((previous) =>
      previous ? mappedImages.find((image) => image.Id === previous.Id) ?? previous : previous,
    );
  }, []);

  useEffect(() => {
    const handleDockerHostChanged = () => {
      setImages([]);
      setSelectedImage(null);
    };
    window.addEventListener(DOCKER_HOST_CHANGED_EVENT, handleDockerHostChanged);
    return () => window.removeEventListener(DOCKER_HOST_CHANGED_EVENT, handleDockerHostChanged);
  }, []);

  return (
    <ImagesContext.Provider value={{ images, selectedImage, loadImages, setSelectedImage }}>
      {children}
    </ImagesContext.Provider>
  );
}

export function useImages(): ImageContextType {
  const context = useContext(ImagesContext);
  if (!context) {
    throw new Error('useImages must be used within an ImagesProvider');
  }
  return context;
}
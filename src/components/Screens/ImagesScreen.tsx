import React from 'react';
import {useImages} from '../../state/ImagesContext';
import ImagesList from '../Images/ImageList';
import ImageDetails from '../Images/ImageDetails';
import {MasterDetail} from '../ui';


export default function ImagesScreen(): JSX.Element {

    const {selectedImage} = useImages();

    return (
        <MasterDetail list={<ImagesList/>}>
            <ImageDetails key={selectedImage?.Id ?? 'empty'}/>
        </MasterDetail>
    )
}

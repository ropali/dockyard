import React from 'react';
import {useNetworks} from '../../state/NetworkContext';
import NetworkList from '../networks/NetworkList';
import NetworkDetails from '../networks/NetworkDetails';
import {MasterDetail} from '../ui';


export default function NetworkScreen(): JSX.Element {
    const {selectedNetwork} = useNetworks();

    return (
        <MasterDetail list={<NetworkList/>}>
            <NetworkDetails key={selectedNetwork?.Id ?? 'empty'}/>
        </MasterDetail>
    );
}

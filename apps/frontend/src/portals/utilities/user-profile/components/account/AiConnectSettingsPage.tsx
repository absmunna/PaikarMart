import React from 'react';
import { AiConnectionsComponent } from '@/portals/utilities/settings-center/components/AiConnectionsComponent';

export const AiConnectSettingsPage: React.FC<{ onRequestSignIn?: () => void }> = ({ onRequestSignIn }) => {
  return <AiConnectionsComponent onRequestSignIn={onRequestSignIn} />;
};

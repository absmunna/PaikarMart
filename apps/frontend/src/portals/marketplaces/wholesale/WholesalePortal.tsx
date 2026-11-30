import React from 'react';
import { CommerceItem, PortalTab, User } from '@/types';
import { WholesaleComingSoonView } from '@/portals/marketplaces/wholesale/components/WholesaleComingSoonView';

interface WholesalePortalProps {
  items: CommerceItem[];
  isLoading?: boolean;
  onAddToCart?: (item: CommerceItem, quantity: number, isWholesale: boolean) => void;
  onBuyNow?: (item: CommerceItem, quantity: number, isWholesale: boolean) => void;
  onSelectTab?: (tab: PortalTab) => void;
  currentUser?: User;
  externalSearchQuery?: string;
  externalSubCategory?: string;
  onResetChildPortal?: () => void;
}

export const WholesalePortal: React.FC<WholesalePortalProps> = ({
  items,
  isLoading = false,
  onSelectTab,
  currentUser,
  externalSearchQuery = '',
  externalSubCategory,
  onResetChildPortal,
}) => (
  <WholesaleComingSoonView
    items={items}
    isLoading={isLoading}
    currentUser={currentUser}
    onSelectTab={onSelectTab}
    externalSearchQuery={externalSearchQuery}
    externalSubCategory={externalSubCategory}
    onResetChildPortal={onResetChildPortal}
  />
);

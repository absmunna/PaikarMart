import React from 'react';
import { 
  ShoppingBag, 
  ExternalLink, 
  Store, 
  Star, 
  Bike, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { Order, CommerceItem, SocialPost } from '@/types';
import { TrendingTopicsWidget } from '@/components/shared/TrendingTopicsWidget';
import { DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';

interface DesktopRightSidebarProps {
  activeOrders: Order[];
  onOpenCart: () => void;
  featuredProducts: CommerceItem[];
  onAddToCart: (item: CommerceItem) => void;
  onOpenStorePortal: (type: any) => void;
  posts?: SocialPost[];
  onSelectTopic?: (topic: string) => void;
}

export const DesktopRightSidebar: React.FC<DesktopRightSidebarProps> = ({
  activeOrders,
  onOpenCart,
  featuredProducts,
  onAddToCart,
  onOpenStorePortal,
  posts,
  onSelectTopic,
}) => {
  return (
    <aside className="hidden xl:block w-72 2xl:w-80 shrink-0 sticky top-[76px] h-[calc(100vh-88px)] overflow-y-auto space-y-4 pl-3 no-scrollbar">
      
      {/* AI Trending Topics Community Pulse Widget */}
      <TrendingTopicsWidget posts={posts} onSelectTopic={onSelectTopic} />

      {/* Live Order Tracker if any active orders exist */}
      {activeOrders.length > 0 && (
        <div className="p-4 rounded-2xl bg-[var(--pm-card)] border border-[var(--pm-border)] shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
              <Bike className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
              <span>Active Order Status</span>
            </span>
            <span className="text-[10px] font-mono tabular-nums text-[var(--pm-success)] font-bold">
              {activeOrders[0].id}
            </span>
          </div>

          <p className="text-xs text-[var(--pm-muted)] leading-relaxed">
            {activeOrders[0].items.length} item(s) being prepared. Delivery address: {activeOrders[0].deliveryAddress}
          </p>

          <button
            type="button"
            onClick={onOpenCart}
            className="w-full py-2 rounded-xl bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] border border-[var(--pm-border)] text-xs font-semibold text-[var(--pm-text)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
          >
            <span>View Details & Receipt</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Verified Commercial Vendors */}
      <div className="p-4 rounded-2xl bg-[var(--pm-card)] border border-[var(--pm-border)] shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
            <span>Featured Sellers</span>
          </span>
          <span className="text-[10px] font-bold text-[var(--pm-success)]">Verified</span>
        </div>

        <div className="divide-y divide-[var(--pm-border)]">
          {[
            { name: 'Apex Electronics Dist.', cat: 'Wholesale B2B', rating: 4.9, sales: '1.2k orders' },
            { name: 'The Urban Artisanal Grill', cat: 'Gourmet Kitchen', rating: 4.8, sales: '3.4k orders' },
            { name: 'FixPro Diagnostics', cat: 'Certified Pro', rating: 4.95, sales: '890 visits' },
          ].map((v) => (
            <div key={v.name} className="flex items-center justify-between gap-2 text-xs py-2 first:pt-0.5 last:pb-0">
              <div className="min-w-0">
                <h5 className="font-bold text-[var(--pm-text)] leading-tight truncate">{v.name}</h5>
                <span className="text-[10px] text-[var(--pm-muted)] tabular-nums block truncate">{v.cat} · {v.sales}</span>
              </div>
              <div className="flex items-center gap-0.5 text-amber-500 font-mono tabular-nums font-bold text-[11px] shrink-0">
                <Star className="w-3 h-3 fill-amber-500" />
                <span>{v.rating}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Trending Products Quick-Add */}
      <div className="p-4 rounded-2xl bg-[var(--pm-card)] border border-[var(--pm-border)] shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-3">
        <span className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
          <ShoppingBag className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
          <span>Quick Commerce Picks</span>
        </span>

        <div className="space-y-2.5">
          {featuredProducts.slice(0, 2).map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-1.5 -mx-1.5 rounded-xl hover:bg-[var(--pm-surface)] transition-colors">
              <img
                src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                alt={item.title}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                }}
                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[var(--pm-surface)] border border-[var(--pm-border)]"
              />
              <div className="flex-1 min-w-0">
                <h5 className="text-xs font-bold text-[var(--pm-text)] truncate">{item.title}</h5>
                <p className="font-mono tabular-nums text-xs font-bold text-[var(--pm-accent)]">৳{item.price.toFixed(2)}</p>
                <button
                  type="button"
                  onClick={() => onAddToCart(item)}
                  className="text-[10px] font-bold text-[var(--pm-accent)] hover:underline mt-0.5 cursor-pointer"
                >
                  + Add to Bag
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

    </aside>
  );
};

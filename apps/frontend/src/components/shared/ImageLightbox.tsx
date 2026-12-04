import React, { useEffect } from 'react';
import { X, Download, ZoomIn, ZoomOut } from 'lucide-react';
import { safeMediaHref, safeMediaSrc } from '@/shared/utils';
import { useLanguage } from '@/contexts/LanguageContext';

interface ImageLightboxProps {
  isOpen: boolean;
  imageUrl: string;
  caption?: string;
  onClose: () => void;
}

/**
 * High-resolution lightbox modal for viewing social feed and profile photos.
 */
export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  isOpen,
  imageUrl,
  caption,
  onClose,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [isZoomed, setIsZoomed] = React.useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'auto';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;
  const safeDownloadHref = safeMediaHref(imageUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? 'ছবির প্রিভিউ' : 'Image Lightbox Preview'}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md animate-fade-in"
    >
      {/* Top Toolbar */}
      <div 
        onClick={(e) => e.stopPropagation()} 
        className="absolute top-4 right-4 z-50 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setIsZoomed(!isZoomed)}
          className="p-3 rounded-full bg-white/10 text-white hover:bg-white/20 transition-all cursor-pointer shadow-lg backdrop-blur-sm"
          title={isZoomed ? (isBn ? 'ছোট করুন' : 'Zoom out') : (isBn ? 'বড় করুন' : 'Zoom in')}
        >
          {isZoomed ? <ZoomOut className="w-5 h-5" /> : <ZoomIn className="w-5 h-5" />}
        </button>
        {safeDownloadHref && (
          <a
            href={safeDownloadHref}
            download="paikarmart-media.jpg"
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-full bg-white/10 text-white hover:bg-white/20 transition-all cursor-pointer shadow-lg backdrop-blur-sm"
            title={isBn ? 'ডাউনলোড' : 'Download image'}
          >
            <Download className="w-5 h-5" />
          </a>
        )}
        <button
          type="button"
          onClick={onClose}
          className="p-3 rounded-full bg-white/10 text-white hover:bg-rose-600 transition-all cursor-pointer shadow-lg backdrop-blur-sm"
          title={isBn ? 'বন্ধ করুন' : 'Close lightbox'}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Image Viewport */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-7xl max-h-[90vh] flex flex-col items-center justify-center overflow-hidden"
      >
        <img
          src={safeMediaSrc(imageUrl)}
          alt="High resolution preview"
          referrerPolicy="no-referrer"
          className={`max-h-[80vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl transition-transform duration-300 ${
            isZoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
          }`}
          onClick={() => setIsZoomed(!isZoomed)}
        />
        {caption && (
          <p className="mt-4 text-center text-sm font-medium text-white/90 max-w-xl px-4 py-2 rounded-xl bg-white/10 backdrop-blur-md">
            {caption}
          </p>
        )}
      </div>
    </div>
  );
};

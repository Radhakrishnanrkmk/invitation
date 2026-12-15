import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { UI_TRANSLATIONS } from '../../data/i18n.ts';
import type { Language, WeddingContent } from '../../types/wedding.ts';

interface PhotoGallerySectionProps {
  content: WeddingContent;
  language: Language;
}

export function PhotoGallerySection({ content, language }: PhotoGallerySectionProps) {
  const { gallery, theme } = content;
  const ui = UI_TRANSLATIONS[language];
  const images = [...gallery.images].sort((a, b) => a.sortOrder - b.sortOrder);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % images.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length,
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, images.length]);

  if (images.length === 0) return null;

  return (
    <section id="gallery" className="relative px-6 py-20 sm:py-28">
      <div className="mx-auto max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-xl text-center"
        >
          <p className="font-wedding-heading text-xs tracking-[0.32em] uppercase opacity-65">
            {gallery.kicker}
          </p>
          <h2
            className={`font-wedding-script mt-2 ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'}`}
            style={{ color: theme.primaryColor }}
          >
            {gallery.heading}
          </h2>
          {gallery.subtitle && (
            <p className="font-wedding-body mt-3 text-sm opacity-75 sm:text-base">
              {gallery.subtitle}
            </p>
          )}
        </motion.div>

        {/* Responsive Masonry-Inspired Editorial Grid */}
        <div className="mt-12 columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3">
          {images.map((item, index) => (
            <motion.figure
              key={item.id}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.65, delay: (index % 3) * 0.08 }}
              className="group break-inside-avoid overflow-hidden rounded-[20px] border border-[#E4D8C9] bg-[#FCF9F4] p-2.5 shadow-[0_10px_28px_rgba(92,70,56,0.08)]"
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(index)}
                aria-label={`View photo: ${item.caption || 'Wedding portrait'}`}
                className="relative block w-full overflow-hidden rounded-[14px] bg-[#EFE7DB] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E6F]"
              >
                {item.url ? (
                  <img
                    src={item.url}
                    alt={item.caption || 'Wedding keepsake'}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-auto w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-[#F1E6F3] to-[#F4E7DA] p-4">
                    <span className="font-wedding-script text-2xl text-[#8B5E6F]">
                      {item.category || 'Keepsake'}
                    </span>
                  </div>
                )}

                <span
                  aria-hidden="true"
                  className="absolute right-3 bottom-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                >
                  <Expand className="h-4 w-4" />
                </span>
              </button>

              {(item.caption || item.category) && (
                <figcaption className="px-2 pt-3 pb-1.5">
                  {item.category && (
                    <span className="font-wedding-heading block text-[10px] tracking-[0.26em] uppercase opacity-55">
                      {item.category}
                    </span>
                  )}
                  {item.caption && (
                    <p className="font-wedding-body mt-0.5 text-xs leading-relaxed opacity-85 sm:text-sm">
                      {item.caption}
                    </p>
                  )}
                </figcaption>
              )}
            </motion.figure>
          ))}
        </div>
      </div>

      {/* Full-Screen Interactive Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && images[lightboxIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D1517]/92 p-4 sm:p-8"
            onClick={() => setLightboxIndex(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Full screen photo preview"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label={ui.closePreviewAria}
              className="absolute top-5 right-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex - 1 + images.length) % images.length);
                  }}
                  aria-label={ui.prevPhotoAria}
                  className="absolute left-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/25 sm:left-6"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIndex((lightboxIndex + 1) % images.length);
                  }}
                  aria-label={ui.nextPhotoAria}
                  className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/25 sm:right-6"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <motion.div
              key={images[lightboxIndex].id}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88vh] max-w-4xl flex-col items-center"
            >
              <img
                src={images[lightboxIndex].url}
                alt={images[lightboxIndex].caption || 'Wedding portrait'}
                referrerPolicy="no-referrer"
                className="max-h-[76vh] w-auto rounded-2xl object-contain shadow-2xl"
              />
              <div className="mt-4 text-center text-white/90">
                <p className="font-wedding-heading text-xs tracking-[0.24em] uppercase opacity-70 tabular-nums">
                  {lightboxIndex + 1} / {images.length}
                  {images[lightboxIndex].category ? ` · ${images[lightboxIndex].category}` : ''}
                </p>
                {images[lightboxIndex].caption && (
                  <p className="font-wedding-body mt-1 text-sm sm:text-base">
                    {images[lightboxIndex].caption}
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

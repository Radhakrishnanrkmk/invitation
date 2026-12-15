import { motion } from 'motion/react';
import { Lock, RotateCcw } from 'lucide-react';
import { UI_TRANSLATIONS } from '../../data/i18n.ts';
import type { Language, WeddingContent } from '../../types/wedding.ts';
import { SacredEmblem } from '../Welcome/SacredEmblem.tsx';

interface ClosingSectionProps {
  content: WeddingContent;
  language: Language;
  onReplayEnvelope?: () => void;
  onOpenAdmin?: () => void;
  isPreview?: boolean;
}

export function ClosingSection({
  content,
  language,
  onReplayEnvelope,
  onOpenAdmin,
  isPreview = false,
}: ClosingSectionProps) {
  const { couple, theme } = content;
  const ui = UI_TRANSLATIONS[language];

  return (
    <footer id="closing" className="relative px-6 pt-16 pb-24 sm:pt-24 sm:pb-28">
      <div className="mx-auto max-w-2xl border-t border-[#DFD3C3] pt-16 text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          <SacredEmblem
            style={couple.closingEmblem}
            color="#5C4A3E"
            initials={couple.coupleInitials}
            size="md"
          />

          {couple.closingMessage && (
            <p className="font-wedding-body mx-auto mt-6 max-w-lg text-base leading-relaxed opacity-85 sm:text-lg">
              {couple.closingMessage}
            </p>
          )}

          {couple.closingSubmessage && (
            <p className="font-wedding-body mx-auto mt-5 max-w-md text-sm leading-relaxed italic opacity-75 sm:text-base">
              {couple.closingSubmessage}
            </p>
          )}

          {/* Stacked Calligraphic Couple Names */}
          {(couple.groomName || couple.brideName) && (
            <div className="mt-10 flex flex-col items-center">
              {couple.groomName && (
                <span
                  className={`font-wedding-script leading-none ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'}`}
                  style={{ color: theme.primaryColor }}
                >
                  {couple.groomName}
                </span>
              )}
              {couple.groomName && couple.brideName && (
                <span
                  className={`font-wedding-script my-2 ${language === 'ta' ? 'text-xl sm:text-2xl' : 'text-3xl sm:text-4xl'}`}
                  style={{ color: '#B89B72' }}
                >
                  {ui.andConnector}
                </span>
              )}
              {couple.brideName && (
                <span
                  className={`font-wedding-script leading-none ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'}`}
                  style={{ color: theme.primaryColor }}
                >
                  {couple.brideName}
                </span>
              )}
            </div>
          )}

          <div className="mx-auto mt-12 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-12 bg-[#D7C9B7]" />
            <span className="h-1.5 w-1.5 rotate-45 bg-[#C4A576]" />
            <span className="h-px w-12 bg-[#D7C9B7]" />
          </div>

          {couple.footerNote && (
            <p
              className={`font-wedding-script mt-6 opacity-75 ${language === 'ta' ? 'text-lg' : 'text-2xl'}`}
            >
              {couple.footerNote}
            </p>
          )}

          {!isPreview && (
            <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs opacity-65">
              {onReplayEnvelope && (
                <button
                  type="button"
                  onClick={onReplayEnvelope}
                  className="font-admin-ui inline-flex items-center gap-1.5 py-2 transition-opacity hover:opacity-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {ui.replayEnvelope}
                </button>
              )}
              {onOpenAdmin && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="font-admin-ui inline-flex items-center gap-1.5 py-2 transition-opacity hover:opacity-100"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {ui.adminCms}
                  </button>
                </>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </footer>
  );
}

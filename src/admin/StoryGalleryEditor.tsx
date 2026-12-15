import { useState } from 'react';
import { ArrowDown, ArrowUp, BookHeart, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import { hydrateWeddingContent } from '../data/defaultContent.ts';
import type {
  GalleryImage,
  Language,
  MediaAsset,
  StoryEntry,
  WeddingContent,
} from '../types/wedding.ts';
import { BilingualToggleBar } from './BilingualToggleBar.tsx';

interface StoryGalleryEditorProps {
  draft: WeddingContent;
  media: MediaAsset[];
  onChange: (next: WeddingContent) => void;
  onUploadFile: (file: File) => Promise<string>;
  onDeleteMedia: (id: string) => Promise<void>;
}

export function StoryGalleryEditor({
  draft,
  media,
  onChange,
  onUploadFile,
  onDeleteMedia,
}: StoryGalleryEditorProps) {
  const [editLang, setEditLang] = useState<Language>('en');
  const hydrated = hydrateWeddingContent(draft);
  const ta = hydrated.translations!.ta;

  const activeStory = editLang === 'en' ? hydrated.story : ta.story;
  const activeGallery = editLang === 'en' ? hydrated.gallery : ta.gallery;

  const sortedStory = [...activeStory.entries].sort((a, b) => a.sortOrder - b.sortOrder);
  const sortedGallery = [...activeGallery.images].sort((a, b) => a.sortOrder - b.sortOrder);

  const commitStory = (nextStory: WeddingContent['story'], syncedImage?: { id: string; imageUrl: string }) => {
    if (editLang === 'en') {
      const taEntries = syncedImage
        ? ta.story.entries.map((e) => (e.id === syncedImage.id ? { ...e, imageUrl: syncedImage.imageUrl } : e))
        : ta.story.entries;
      onChange({
        ...hydrated,
        story: nextStory,
        translations: { ta: { ...ta, story: { ...ta.story, entries: taEntries } } },
      });
    } else {
      const enEntries = syncedImage
        ? hydrated.story.entries.map((e) => (e.id === syncedImage.id ? { ...e, imageUrl: syncedImage.imageUrl } : e))
        : hydrated.story.entries;
      onChange({
        ...hydrated,
        story: { ...hydrated.story, entries: enEntries },
        translations: { ta: { ...ta, story: nextStory } },
      });
    }
  };

  const commitGallery = (nextGallery: WeddingContent['gallery'], syncedImage?: { id: string; url: string }) => {
    if (editLang === 'en') {
      const taImages = syncedImage
        ? ta.gallery.images.map((g) => (g.id === syncedImage.id ? { ...g, url: syncedImage.url } : g))
        : ta.gallery.images;
      onChange({
        ...hydrated,
        gallery: nextGallery,
        translations: { ta: { ...ta, gallery: { ...ta.gallery, images: taImages } } },
      });
    } else {
      const enImages = syncedImage
        ? hydrated.gallery.images.map((g) => (g.id === syncedImage.id ? { ...g, url: syncedImage.url } : g))
        : hydrated.gallery.images;
      onChange({
        ...hydrated,
        gallery: { ...hydrated.gallery, images: enImages },
        translations: { ta: { ...ta, gallery: nextGallery } },
      });
    }
  };

  const setStoryEntries = (entries: StoryEntry[], syncedImage?: { id: string; imageUrl: string }) => {
    const normalized = entries.map((e, i) => ({ ...e, sortOrder: i }));
    commitStory({ ...activeStory, entries: normalized }, syncedImage);
  };

  const setGalleryImages = (images: GalleryImage[], syncedImage?: { id: string; url: string }) => {
    const normalized = images.map((img, i) => ({ ...img, sortOrder: i }));
    commitGallery({ ...activeGallery, images: normalized }, syncedImage);
  };

  const addStoryEntry = () => {
    const id = `story-${Date.now()}`;
    const idx = hydrated.story.entries.length;
    const imgUrl = media[0]?.url || '';
    const enItem: StoryEntry = {
      id,
      title: 'New Chapter',
      milestoneDate: `Chapter 0${idx + 1}`,
      caption: 'Add a cherished memory from your journey together.',
      imageUrl: imgUrl,
      sortOrder: idx,
    };
    const taItem: StoryEntry = {
      id,
      title: 'புதிய அத்தியாயம்',
      milestoneDate: `அத்தியாயம் 0${idx + 1}`,
      caption: 'உங்கள் இனிய பயணத்தின் அழகிய நினைவை இங்கே சேர்க்கவும்.',
      imageUrl: imgUrl,
      sortOrder: idx,
    };
    onChange({
      ...hydrated,
      story: { ...hydrated.story, entries: [...hydrated.story.entries, enItem] },
      translations: {
        ta: { ...ta, story: { ...ta.story, entries: [...ta.story.entries, taItem] } },
      },
    });
  };

  const deleteStoryEntry = (id: string) => {
    onChange({
      ...hydrated,
      story: {
        ...hydrated.story,
        entries: hydrated.story.entries.filter((e) => e.id !== id).map((e, i) => ({ ...e, sortOrder: i })),
      },
      translations: {
        ta: {
          ...ta,
          story: {
            ...ta.story,
            entries: ta.story.entries.filter((e) => e.id !== id).map((e, i) => ({ ...e, sortOrder: i })),
          },
        },
      },
    });
  };

  const moveStory = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sortedStory.length) return;
    const copy = [...sortedStory];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setStoryEntries(copy);
  };

  const moveGallery = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sortedGallery.length) return;
    const copy = [...sortedGallery];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setGalleryImages(copy);
  };

  const handleAddGalleryUpload = async (file: File) => {
    const url = await onUploadFile(file);
    const id = `gal-${Date.now()}`;
    const idx = hydrated.gallery.images.length;
    const cleanName = file.name.replace(/\.[^.]+$/, '');
    onChange({
      ...hydrated,
      gallery: {
        ...hydrated.gallery,
        images: [
          ...hydrated.gallery.images,
          { id, url, caption: cleanName, category: 'Wedding', sortOrder: idx },
        ],
      },
      translations: {
        ta: {
          ...ta,
          gallery: {
            ...ta.gallery,
            images: [
              ...ta.gallery.images,
              { id, url, caption: cleanName, category: 'திருமணம்', sortOrder: idx },
            ],
          },
        },
      },
    });
  };

  const deleteGalleryImage = (id: string) => {
    onChange({
      ...hydrated,
      gallery: {
        ...hydrated.gallery,
        images: hydrated.gallery.images.filter((g) => g.id !== id).map((g, i) => ({ ...g, sortOrder: i })),
      },
      translations: {
        ta: {
          ...ta,
          gallery: {
            ...ta.gallery,
            images: ta.gallery.images.filter((g) => g.id !== id).map((g, i) => ({ ...g, sortOrder: i })),
          },
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <BilingualToggleBar
        activeLang={editLang}
        onChange={setEditLang}
        contextLabel="Edit English and Tamil story chapters and gallery captions independently; uploaded images sync automatically."
      />

      {/* Section F: Couple Story Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <BookHeart className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Our Story Deck &amp; Timeline ({editLang === 'en' ? 'English' : 'தமிழ்'})
              </h2>
              <p className="text-xs text-slate-500">
                Edit intro copy and manage swipeable illustrated story chapters.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={addStoryEntry}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Chapter
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Section Kicker</label>
            <input
              type="text"
              value={activeStory.kicker}
              onChange={(e) => commitStory({ ...activeStory, kicker: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Section Heading</label>
            <input
              type="text"
              value={activeStory.heading}
              onChange={(e) => commitStory({ ...activeStory, heading: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Intro Description</label>
            <textarea
              rows={2}
              value={activeStory.intro}
              onChange={(e) => commitStory({ ...activeStory, intro: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 space-y-4">
          {sortedStory.map((entry, idx) => (
            <div
              key={entry.id}
              className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 md:grid-cols-[120px_1fr]"
            >
              <div className="space-y-2">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
                  {entry.imageUrl ? (
                    <img
                      src={entry.imageUrl}
                      alt={entry.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <label className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                  <Upload className="h-3 w-3" />
                  Replace
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await onUploadFile(file);
                      setStoryEntries(
                        sortedStory.map((item) =>
                          item.id === entry.id ? { ...item, imageUrl: url } : item,
                        ),
                        { id: entry.id, imageUrl: url },
                      );
                    }}
                  />
                </label>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-admin-mono text-xs text-slate-500">
                    Card {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveStory(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move chapter up"
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStory(idx, 1)}
                      disabled={idx === sortedStory.length - 1}
                      aria-label="Move chapter down"
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStoryEntry(entry.id)}
                      aria-label="Delete chapter"
                      className="rounded-md border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={entry.milestoneDate}
                    placeholder="Chapter / Date"
                    onChange={(e) =>
                      setStoryEntries(
                        sortedStory.map((item) =>
                          item.id === entry.id
                            ? { ...item, milestoneDate: e.target.value }
                            : item,
                        ),
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={entry.title}
                    placeholder="Chapter title"
                    onChange={(e) =>
                      setStoryEntries(
                        sortedStory.map((item) =>
                          item.id === entry.id ? { ...item, title: e.target.value } : item,
                        ),
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <textarea
                  rows={2}
                  value={entry.caption}
                  placeholder="Story caption"
                  onChange={(e) =>
                    setStoryEntries(
                      sortedStory.map((item) =>
                        item.id === entry.id ? { ...item, caption: e.target.value } : item,
                      ),
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section D: Photo Gallery & Image Manager */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Photo Gallery &amp; Media Manager ({editLang === 'en' ? 'English' : 'தமிழ்'})
              </h2>
              <p className="text-xs text-slate-500">
                Upload, replace, reorder, caption, and remove gallery photographs.
              </p>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap">
            <Upload className="h-3.5 w-3.5" />
            Upload Photo to Gallery
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                await handleAddGalleryUpload(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Gallery Kicker</label>
            <input
              type="text"
              value={activeGallery.kicker}
              onChange={(e) => commitGallery({ ...activeGallery, kicker: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Gallery Heading</label>
            <input
              type="text"
              value={activeGallery.heading}
              onChange={(e) => commitGallery({ ...activeGallery, heading: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Gallery Subtitle</label>
            <input
              type="text"
              value={activeGallery.subtitle}
              onChange={(e) => commitGallery({ ...activeGallery, subtitle: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedGallery.map((img, idx) => (
            <div
              key={img.id}
              className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 p-3"
            >
              <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-slate-200">
                <img
                  src={img.url}
                  alt={img.caption || 'Gallery item'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <input
                type="text"
                value={img.category}
                placeholder="Category"
                onChange={(e) =>
                  setGalleryImages(
                    sortedGallery.map((g) =>
                      g.id === img.id ? { ...g, category: e.target.value } : g,
                    ),
                  )
                }
                className="mt-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
              <input
                type="text"
                value={img.caption}
                placeholder="Caption"
                onChange={(e) =>
                  setGalleryImages(
                    sortedGallery.map((g) =>
                      g.id === img.id ? { ...g, caption: e.target.value } : g,
                    ),
                  )
                }
                className="mt-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
              <div className="mt-2.5 flex items-center justify-between gap-1">
                <label className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
                  Replace
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = await onUploadFile(file);
                      setGalleryImages(
                        sortedGallery.map((g) => (g.id === img.id ? { ...g, url } : g)),
                        { id: img.id, url },
                      );
                    }}
                  />
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveGallery(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move photo earlier"
                    className="rounded-md border border-slate-200 bg-white p-1 text-slate-600 disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveGallery(idx, 1)}
                    disabled={idx === sortedGallery.length - 1}
                    aria-label="Move photo later"
                    className="rounded-md border border-slate-200 bg-white p-1 text-slate-600 disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteGalleryImage(img.id)}
                    aria-label="Delete photo"
                    className="rounded-md border border-rose-200 bg-white p-1 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {media.length > 0 && (
          <div className="mt-8 border-t border-slate-100 pt-5">
            <h3 className="text-xs font-semibold text-slate-700">
              Media Library ({media.length} assets)
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {media
                .filter((m) => m.mimeType.startsWith('image/'))
                .map((asset) => (
                  <div
                    key={asset.id}
                    className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={asset.url}
                      alt={asset.name}
                      referrerPolicy="no-referrer"
                      className="aspect-square w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-1 px-2 py-1">
                      <span className="truncate text-[10px] text-slate-600">{asset.name}</span>
                      {asset.url.startsWith('/uploads/') && (
                        <button
                          type="button"
                          onClick={() => void onDeleteMedia(asset.id)}
                          aria-label={`Remove ${asset.name}`}
                          className="text-rose-500 hover:text-rose-700"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

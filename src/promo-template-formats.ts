export const promoFormats = {
  feed: [1080, 1350],
  square: [1080, 1080],
  story: [1080, 1920],
  horizontal: [1280, 720]
} as const;

export type PromoFormat = keyof typeof promoFormats;

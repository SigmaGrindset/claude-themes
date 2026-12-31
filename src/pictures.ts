/**
 * The themes that are made from a picture. The pictures belong to other people, so they aren't in the repository:
 * a build has the themes whose picture is in the folder `pictures`, as `<id>.webp`.
 */
export const PICTURE_IDS = ['hole', 'nebula', 'sea', 'earth', 'storm', 'orbit', 'dusk', 'ember', 'folds', 'marble', 'waves', 'mono', 'sand'] as const;
export type PictureId = (typeof PICTURE_IDS)[number];

/** Filled in by wxt.config.ts. */
declare const CT_PICTURES: readonly PictureId[] | undefined;

/** The ones this build has. Code that runs without a build, such as the tests, sees all of them. */
export const pictures: readonly PictureId[] = typeof CT_PICTURES === 'undefined' ? PICTURE_IDS : CT_PICTURES;

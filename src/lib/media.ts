export type DataMode = 'standard' | 'low';
export type Connection = 'wifi' | 'cellular' | 'none' | 'unknown';

export type MediaPlan = {
  /** Show the thumbnail image (small, always fine when online or cached). */
  thumbnail: boolean;
  /** Stream or download the exercise video now. */
  video: boolean;
};

/**
 * Low-data mode: thumbnails only, videos download on Wi-Fi only.
 * Standard mode: videos on any connection. Cached videos always play.
 */
export function planMedia(opts: {
  dataMode: DataMode;
  connection: Connection;
  hasThumbnail: boolean;
  hasVideo: boolean;
  videoCached: boolean;
}): MediaPlan {
  const online = opts.connection === 'wifi' || opts.connection === 'cellular';
  const videoAllowed =
    opts.videoCached ||
    (online && (opts.dataMode === 'standard' || opts.connection === 'wifi'));
  return {
    thumbnail: opts.hasThumbnail,
    video: opts.hasVideo && videoAllowed,
  };
}

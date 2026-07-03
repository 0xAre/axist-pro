import { MusicLink } from '../types';

export interface ParsedMusicUrl {
  type: MusicLink['type'];
  kind: MusicLink['kind'];
  embedUrl: string;
}

const SPOTIFY_RE = /open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)/i;

const YT_VIDEO_ID = '[A-Za-z0-9_-]{11}';
const YT_PATTERNS: RegExp[] = [
  new RegExp(`youtube\\.com\\/watch\\?(?:.*&)?v=(${YT_VIDEO_ID})`, 'i'),
  new RegExp(`youtu\\.be\\/(${YT_VIDEO_ID})`, 'i'),
  new RegExp(`youtube\\.com\\/shorts\\/(${YT_VIDEO_ID})`, 'i'),
  new RegExp(`youtube\\.com\\/live\\/(${YT_VIDEO_ID})`, 'i'),
  new RegExp(`youtube\\.com\\/embed\\/(${YT_VIDEO_ID})`, 'i'),
];
const YT_PLAYLIST_RE = /youtube\.com\/playlist\?(?:.*&)?list=([A-Za-z0-9_-]+)/i;

/**
 * Parse URL Spotify/YouTube menjadi embed URL resmi.
 * Return null jika link tidak dikenali — komponen wajib menampilkan error jujur.
 */
export const parseMusicUrl = (raw: string): ParsedMusicUrl | null => {
  const url = raw.trim();
  if (!url) return null;

  const spotify = url.match(SPOTIFY_RE);
  if (spotify) {
    const kind = spotify[1].toLowerCase() as MusicLink['kind'];
    const id = spotify[2];
    return {
      type: 'spotify',
      kind,
      embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`,
    };
  }

  const ytPlaylist = url.match(YT_PLAYLIST_RE);
  if (ytPlaylist) {
    return {
      type: 'youtube',
      kind: 'playlist',
      embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${ytPlaylist[1]}`,
    };
  }

  for (const pattern of YT_PATTERNS) {
    const matched = url.match(pattern);
    if (matched) {
      return {
        type: 'youtube',
        kind: 'video',
        embedUrl: `https://www.youtube-nocookie.com/embed/${matched[1]}`,
      };
    }
  }

  return null;
};

/** Tinggi iframe yang disarankan per jenis konten. YouTube pakai aspect-video (return 0). */
export const getSuggestedEmbedHeight = (type: MusicLink['type'], kind: MusicLink['kind']): number => {
  if (type === 'youtube') return 0; // gunakan aspect ratio 16:9 via CSS
  if (kind === 'track' || kind === 'episode') return 152;
  return 352; // album, playlist, show, artist
};

/** Label default untuk link yang belum diberi judul oleh user. */
export const getDefaultTitle = (type: MusicLink['type'], kind: MusicLink['kind']): string => {
  const kindLabel: Record<MusicLink['kind'], string> = {
    track: 'Track', album: 'Album', playlist: 'Playlist',
    video: 'Video', episode: 'Episode', show: 'Podcast', artist: 'Artist',
  };
  return `${type === 'spotify' ? 'Spotify' : 'YouTube'} ${kindLabel[kind]}`;
};

import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady: () => void;
  }
}

interface YoutubePlayerProps {
  onReady?: (player: any) => void;
  onStateChange?: (state: number) => void;
}

export function YoutubePlayer({ onReady, onStateChange }: YoutubePlayerProps = {}) {
  const playerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load YouTube IFrame API
    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

      window.onYouTubeIframeAPIReady = () => {
        console.log('YouTube API ready, initializing player...');
        initPlayer();
      };
    } else if (window.YT && window.YT.Player) {
      console.log('YouTube API already loaded, initializing player...');
      initPlayer();
    }

    function initPlayer() {
      if (containerRef.current && !playerRef.current && window.YT && window.YT.Player) {
        console.log('Creating YouTube player...');
        playerRef.current = new window.YT.Player(containerRef.current, {
          height: '0',
          width: '0',
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
          },
          events: {
            onReady: (event: any) => {
              console.log('YouTube player ready!');
              onReady?.(event.target);
            },
            onStateChange: (event: any) => {
              console.log('YouTube player state changed:', event.data);
              onStateChange?.(event.data);
            },
          },
        });
      }
    }

    return () => {
      if (playerRef.current && playerRef.current.destroy) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [onReady, onStateChange]);

  return <div ref={containerRef} style={{ display: 'none' }} />;
}

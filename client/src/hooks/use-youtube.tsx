import { useEffect, useRef, useState } from 'react';

interface UseYouTubeOptions {
  onStateChange?: (state: number) => void;
  onTimeUpdate?: (time: number) => void;
  onDurationChange?: (duration: number) => void;
}

export function useYouTube(options: UseYouTubeOptions = {}) {
  const { onStateChange, onTimeUpdate, onDurationChange } = options;
  const [player, setPlayer] = useState<any>(null);
  const [isReady, setIsReady] = useState(false);
  const timeUpdateInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handlePlayerReady = (playerInstance: any) => {
      console.log('YouTube player ready in hook:', playerInstance);
      setPlayer(playerInstance);
      setIsReady(true);
      
      // Set up time update interval
      if (timeUpdateInterval.current) {
        clearInterval(timeUpdateInterval.current);
      }
      
      timeUpdateInterval.current = setInterval(() => {
        if (playerInstance && typeof playerInstance.getCurrentTime === 'function') {
          try {
            const currentTime = playerInstance.getCurrentTime();
            const duration = playerInstance.getDuration();
            
            onTimeUpdate?.(currentTime);
            
            if (duration && duration !== Infinity && duration > 0) {
              onDurationChange?.(duration);
            }
          } catch (error) {
            console.error('Error getting player time:', error);
          }
        }
      }, 1000);
    };

    const handleStateChange = (state: number) => {
      console.log('YouTube state change in hook:', state);
      onStateChange?.(state);
    };

    // Set up global callbacks for YouTube player
    const originalOnReady = window.onYouTubePlayerReady;
    const originalOnStateChange = window.onYouTubePlayerStateChange;

    window.onYouTubePlayerReady = handlePlayerReady;
    window.onYouTubePlayerStateChange = handleStateChange;

    return () => {
      if (timeUpdateInterval.current) {
        clearInterval(timeUpdateInterval.current);
      }
      
      // Restore original callbacks
      window.onYouTubePlayerReady = originalOnReady;
      window.onYouTubePlayerStateChange = originalOnStateChange;
    };
  }, [onStateChange, onTimeUpdate, onDurationChange]);

  const loadVideo = (videoId: string) => {
    if (player && isReady && typeof player.loadVideoById === 'function') {
      player.loadVideoById(videoId);
    }
  };

  const playVideo = () => {
    if (player && isReady && typeof player.playVideo === 'function') {
      player.playVideo();
    }
  };

  const pauseVideo = () => {
    if (player && isReady && typeof player.pauseVideo === 'function') {
      player.pauseVideo();
    }
  };

  const seekTo = (seconds: number) => {
    if (player && isReady && typeof player.seekTo === 'function') {
      player.seekTo(seconds, true);
    }
  };

  return {
    player,
    isReady,
    loadVideo,
    playVideo,
    pauseVideo,
    seekTo,
  };
}

// Extend window interface for YouTube API callbacks
declare global {
  interface Window {
    onYouTubePlayerReady?: (player: any) => void;
    onYouTubePlayerStateChange?: (state: number) => void;
  }
}

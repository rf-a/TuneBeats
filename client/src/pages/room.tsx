import { useEffect, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Music, Users, MoreVertical, Plus, Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";
import { useYouTube } from "@/hooks/use-youtube";
import { YoutubePlayer } from "@/components/ui/youtube-player";
import { QueueItem } from "@/components/ui/queue-item";
import { AddMusicModal } from "@/components/ui/add-music-modal";
import { RoomOptionsModal } from "@/components/ui/room-options-modal";
import { apiRequest } from "@/lib/queryClient";
import type { RoomInfo, Track } from "@shared/schema";

export default function Room() {
  const [, params] = useRoute("/room/:roomId");
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [showRoomOptions, setShowRoomOptions] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const roomId = params?.roomId;
  const userId = localStorage.getItem("userId");

  // Redirect if no user ID
  useEffect(() => {
    if (!userId) {
      setLocation("/");
    }
  }, [userId, setLocation]);

  // Fetch room info
  const { data: roomInfo, isLoading } = useQuery<RoomInfo>({
    queryKey: ["/api/rooms", roomId],
    enabled: !!roomId,
    refetchInterval: 5000, // Refetch every 5 seconds for activity tracking
  });

  // WebSocket for real-time sync
  const { sendMessage, isConnected } = useWebSocket("/ws", {
    onConnect: () => {
      if (userId && roomId) {
        sendMessage({
          type: "join_room",
          payload: { userId, roomId },
        });
      }
    },
    onMessage: (message) => {
      switch (message.type) {
        case "playback_sync":
          const { action, isPlaying: newIsPlaying, currentTime: newCurrentTime, currentTrackId } = message.payload;
          
          console.log('Received playback sync:', { action, newIsPlaying, newCurrentTime, currentTrackId });
          
          if (action === "play" || action === "pause") {
            setIsPlaying(newIsPlaying);
            if (player) {
              if (newIsPlaying) {
                player.playVideo();
              } else {
                player.pauseVideo();
              }
              if (newCurrentTime !== undefined) {
                player.seekTo(newCurrentTime, true);
              }
            }
          } else if (action === "next" || action === "previous") {
            // Track changed - refresh room data to get new current track
            queryClient.invalidateQueries({ queryKey: ["/api/rooms", roomId] });
          }
          
          if (newCurrentTime !== undefined) {
            setCurrentTime(newCurrentTime);
          }
          
          // Invalidate room info to get updated state
          queryClient.invalidateQueries({ queryKey: ["/api/rooms", roomId] });
          break;
          
        case "track_started":
          // First track was added and started playing automatically
          const { track: startedTrack, isPlaying: trackIsPlaying, currentTime: trackCurrentTime } = message.payload;
          setIsPlaying(trackIsPlaying);
          if (player && startedTrack) {
            loadVideo(startedTrack.youtubeId);
            setTimeout(() => {
              if (trackIsPlaying) {
                player.playVideo();
              }
              if (trackCurrentTime > 0) {
                player.seekTo(trackCurrentTime, true);
              }
            }, 1000);
          }
          queryClient.invalidateQueries({ queryKey: ["/api/rooms", roomId] });
          break;
          
        case "track_added":
        case "track_removed":
          queryClient.invalidateQueries({ queryKey: ["/api/rooms", roomId] });
          break;
          
        case "user_joined":
        case "user_left":
          queryClient.invalidateQueries({ queryKey: ["/api/rooms", roomId] });
          break;
      }
    },
  });

  // YouTube player integration
  const { player, loadVideo } = useYouTube({
    onStateChange: (state) => {
      const newIsPlaying = state === 1; // YT.PlayerState.PLAYING
      setIsPlaying(newIsPlaying);
      
      // Sync playback state with other users
      if (userId && roomId) {
        updatePlaybackMutation.mutate({
          isPlaying: newIsPlaying,
          currentTime: player?.getCurrentTime() || 0,
          currentTrackId: roomInfo?.playbackState.currentTrack?.id,
        });
      }
    },
    onTimeUpdate: (time) => {
      setCurrentTime(time);
    },
    onDurationChange: (dur) => {
      setDuration(dur);
    },
  });

  // Update playback state mutation
  const updatePlaybackMutation = useMutation({
    mutationFn: async (data: { isPlaying?: boolean; currentTime: number; currentTrackId?: string }) => {
      const res = await apiRequest("POST", `/api/rooms/${roomId}/playback`, data);
      return res.json();
    },
  });

  // Load current track when room info changes
  useEffect(() => {
    if (roomInfo?.playbackState.currentTrack && player) {
      const track = roomInfo.playbackState.currentTrack;
      console.log('Loading track:', track.title, track.youtubeId);
      loadVideo(track.youtubeId);
      
      // Update local state
      setIsPlaying(roomInfo.playbackState.isPlaying);
      
      // Sync playback state after video loads
      setTimeout(() => {
        console.log('Syncing playback state:', { 
          isPlaying: roomInfo.playbackState.isPlaying, 
          currentTime: roomInfo.playbackState.currentTime 
        });
        
        if (roomInfo.playbackState.isPlaying) {
          player.playVideo();
        } else {
          player.pauseVideo();
        }
        
        if (roomInfo.playbackState.currentTime > 0) {
          player.seekTo(roomInfo.playbackState.currentTime, true);
        }
      }, 1500); // Increased timeout for better video loading
    }
  }, [roomInfo?.playbackState.currentTrack?.id, player, loadVideo]);

  const handlePlayPause = () => {
    if (!player || !roomId) {
      console.log('Cannot play/pause:', { player: !!player, roomId });
      return;
    }
    
    const newIsPlaying = !isPlaying;
    const time = player.getCurrentTime ? player.getCurrentTime() : 0;
    
    console.log('Play/pause action:', { newIsPlaying, time, currentTrack: !!roomInfo?.playbackState.currentTrack });
    
    if (newIsPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }
    
    // Send WebSocket message for real-time sync
    sendMessage({
      type: "playback_control",
      payload: {
        action: newIsPlaying ? "play" : "pause",
        currentTime: time,
      },
    });
  };

  const handleNext = () => {
    if (!roomInfo?.playbackState.queue.length) {
      console.log('No tracks in queue for next');
      return;
    }
    
    const currentTrack = roomInfo.playbackState.currentTrack;
    const currentIndex = currentTrack 
      ? roomInfo.playbackState.queue.findIndex(t => t.id === currentTrack.id)
      : -1;
    
    const nextIndex = currentIndex + 1;
    if (nextIndex < roomInfo.playbackState.queue.length) {
      const nextTrack = roomInfo.playbackState.queue[nextIndex];
      console.log('Playing next track:', nextTrack.title);
      
      sendMessage({
        type: "playback_control",
        payload: {
          action: "next",
          trackId: nextTrack.id,
          currentTime: 0,
        },
      });
    } else {
      console.log('No next track available');
    }
  };

  const handlePrevious = () => {
    if (!roomInfo?.playbackState.queue.length) {
      console.log('No tracks in queue for previous');
      return;
    }
    
    const currentTrack = roomInfo.playbackState.currentTrack;
    const currentIndex = currentTrack 
      ? roomInfo.playbackState.queue.findIndex(t => t.id === currentTrack.id)
      : 0;
    
    const prevIndex = currentIndex - 1;
    if (prevIndex >= 0) {
      const prevTrack = roomInfo.playbackState.queue[prevIndex];
      console.log('Playing previous track:', prevTrack.title);
      
      sendMessage({
        type: "playback_control",
        payload: {
          action: "previous",
          trackId: prevTrack.id,
          currentTime: 0,
        },
      });
    } else {
      console.log('No previous track available');
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark-bg flex items-center justify-center">
        <div className="text-text-primary">Loading room...</div>
      </div>
    );
  }

  if (!roomInfo) {
    return (
      <div className="min-h-screen bg-dark-bg flex items-center justify-center">
        <div className="text-center">
          <p className="text-text-primary mb-4">Room not found</p>
          <Button onClick={() => setLocation("/")} className="bg-spotify-green hover:bg-green-500">
            Go Home
          </Button>
        </div>
      </div>
    );
  }

  const currentTrack = roomInfo.playbackState.currentTrack;
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="h-screen flex flex-col bg-dark-bg text-text-primary overflow-hidden">
      {/* Header */}
      <header className="bg-dark-surface px-4 py-3 flex items-center justify-between border-b border-dark-elevated">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-spotify-green rounded-full flex items-center justify-center">
            <Music className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-lg font-semibold">SyncBeats</h1>
            <p className="text-xs text-text-secondary">{roomInfo.room.name}</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-spotify-green animate-pulse' : 'bg-red-500'}`} />
            <span className="text-xs text-text-secondary">{roomInfo.users.length} listening</span>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowRoomOptions(true)}
            className="p-2 hover:bg-dark-elevated rounded-full"
          >
            <MoreVertical className="h-4 w-4 text-text-secondary" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {/* Currently Playing */}
        <section className="px-4 py-6 bg-gradient-to-b from-dark-surface to-dark-bg">
          <div className="text-center">
            {/* Album Art */}
            <div className="relative mx-auto w-64 h-64 rounded-2xl overflow-hidden shadow-2xl mb-6">
              {currentTrack ? (
                <>
                  <img
                    src={currentTrack.thumbnail}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                  {isPlaying && (
                    <div className="absolute inset-0 bg-spotify-green opacity-20 animate-pulse" />
                  )}
                </>
              ) : (
                <div className="w-full h-full bg-dark-elevated flex items-center justify-center">
                  <Music className="h-16 w-16 text-text-secondary" />
                </div>
              )}
            </div>
            
            {/* Track Info */}
            {currentTrack ? (
              <div className="space-y-2 mb-6">
                <h2 className="text-xl font-semibold">{currentTrack.title}</h2>
                <p className="text-text-secondary">{currentTrack.artist}</p>
                <p className="text-sm text-text-secondary">
                  by <span className="text-spotify-green">
                    {roomInfo.users.find(u => u.id === currentTrack.addedBy)?.username || 'Unknown'}
                  </span>
                </p>
              </div>
            ) : (
              <div className="space-y-2 mb-6">
                <h2 className="text-xl font-semibold text-text-secondary">No track playing</h2>
                <p className="text-text-secondary">Add music to get started</p>
              </div>
            )}

            {/* Progress Bar */}
            <div className="space-y-2 mb-6">
              <Progress value={progress} className="w-full bg-dark-elevated" />
              <div className="flex justify-between text-xs text-text-secondary">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Playback Controls */}
        <section className="px-4 py-6">
          <div className="flex items-center justify-center space-x-8">
            <Button
              variant="ghost"
              size="lg"
              onClick={handlePrevious}
              className="p-3 hover:bg-dark-elevated rounded-full"
              disabled={!currentTrack}
            >
              <SkipBack className="h-6 w-6 text-text-secondary" />
            </Button>
            
            <Button
              onClick={handlePlayPause}
              disabled={!currentTrack}
              className="w-16 h-16 bg-spotify-green hover:bg-green-500 rounded-full"
            >
              {isPlaying ? (
                <Pause className="h-8 w-8 text-dark-bg" />
              ) : (
                <Play className="h-8 w-8 text-dark-bg ml-1" />
              )}
            </Button>
            
            <Button
              variant="ghost"
              size="lg"
              onClick={handleNext}
              className="p-3 hover:bg-dark-elevated rounded-full"
              disabled={!currentTrack}
            >
              <SkipForward className="h-6 w-6 text-text-secondary" />
            </Button>
          </div>

          {/* Secondary Controls */}
          <div className="flex items-center justify-center space-x-6 mt-6">
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-2 hover:bg-dark-elevated rounded-full"
              onClick={() => toast({ title: "Shuffle", description: "Coming soon!" })}
            >
              <Shuffle className="h-4 w-4 text-text-secondary" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-2 hover:bg-dark-elevated rounded-full"
              onClick={() => toast({ title: "Repeat", description: "Coming soon!" })}
            >
              <Repeat className="h-4 w-4 text-text-secondary" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-2 hover:bg-dark-elevated rounded-full"
              onClick={() => toast({ title: "Volume", description: "Use your device volume controls" })}
            >
              <Volume2 className="h-4 w-4 text-text-secondary" />
            </Button>
          </div>
        </section>

        {/* Queue */}
        <section className="px-4 pb-24">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Up Next</h3>
            {roomInfo.playbackState.queue.length > 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-text-secondary hover:text-text-primary"
                onClick={() => {
                  toast({
                    title: "Clear Queue",
                    description: "This feature is coming soon!",
                  });
                }}
              >
                Clear all
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {roomInfo.playbackState.queue.length === 0 ? (
              <div className="text-center py-8 text-text-secondary">
                <Music className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No tracks in queue</p>
                <p className="text-sm">Add music to get started</p>
              </div>
            ) : (
              roomInfo.playbackState.queue.map((track) => (
                <QueueItem
                  key={track.id}
                  track={track}
                  addedBy={roomInfo.users.find(u => u.id === track.addedBy)?.username || 'Unknown'}
                  isCurrentUser={track.addedBy === userId}
                  onRemove={() => {
                    // TODO: Implement track removal
                  }}
                />
              ))
            )}
          </div>
        </section>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-dark-surface border-t border-dark-elevated px-4 py-4 safe-area-bottom">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 flex-1">
            <div className="w-10 h-10 bg-dark-elevated rounded-full flex items-center justify-center">
              <Users className="h-5 w-5 text-text-secondary" />
            </div>
            <div className="text-left">
              <p className="text-base font-medium">Room: {roomInfo.room.code}</p>
              <p className="text-sm text-text-secondary">Tap to share</p>
            </div>
          </div>

          <Button
            onClick={() => setIsAddModalOpen(true)}
            className="bg-spotify-green hover:bg-green-500 text-dark-bg px-6 py-3 rounded-full h-12 text-base font-medium active:scale-95 transition-transform"
          >
            <Plus className="h-5 w-5 mr-2" />
            <span className="font-medium">Add Music</span>
          </Button>
        </div>
      </nav>

      {/* Hidden YouTube Player */}
      <YoutubePlayer
        onReady={(playerInstance) => {
          console.log('YouTube player instance received:', playerInstance);
          // The useYouTube hook will handle this through global callbacks
        }}
        onStateChange={(state) => {
          console.log('YouTube player state change received:', state);
          // The useYouTube hook will handle this through global callbacks
        }}
      />

      {/* Modals */}
      <AddMusicModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        roomId={roomId!}
        userId={userId!}
      />
      
      <RoomOptionsModal
        isOpen={showRoomOptions}
        onClose={() => setShowRoomOptions(false)}
        room={roomInfo.room}
        onLeaveRoom={() => setLocation("/")}
      />
    </div>
  );
}

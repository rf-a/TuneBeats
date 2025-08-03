import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Link, List, Plus } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AddMusicModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  userId: string;
}

interface YouTubeSearchResult {
  id: { videoId: string };
  snippet: {
    title: string;
    channelTitle: string;
    thumbnails: {
      medium: { url: string };
    };
  };
}

export function AddMusicModal({ isOpen, onClose, roomId, userId }: AddMusicModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Search YouTube
  const { data: searchResults, isLoading: isSearching } = useQuery<{items: YouTubeSearchResult[]}>({
    queryKey: [`/api/youtube/search/${encodeURIComponent(searchQuery)}`],
    enabled: searchQuery.length > 0,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Add track mutation
  const addTrackMutation = useMutation({
    mutationFn: async (trackData: {
      youtubeId: string;
      title: string;
      artist: string;
      duration: number;
      thumbnail: string;
      addedBy: string;
    }) => {
      const res = await apiRequest("POST", `/api/rooms/${roomId}/tracks`, trackData);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rooms", roomId] });
      toast({
        title: "Success",
        description: "Track added to queue!",
      });
      onClose();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add track. Please try again.",
        variant: "destructive",
      });
    },
  });

  const extractVideoId = (url: string): string | null => {
    const regex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/;
    const match = url.match(regex);
    return match ? match[1] : null;
  };

  const handleAddFromUrl = async () => {
    const videoId = extractVideoId(urlInput);
    if (!videoId) {
      toast({
        title: "Error",
        description: "Invalid YouTube URL",
        variant: "destructive",
      });
      return;
    }

    try {
      // Fetch video details from YouTube API
      const response = await apiRequest("GET", `/api/youtube/video/${videoId}`);
      const videoData = await response.json();
      
      addTrackMutation.mutate({
        youtubeId: videoId,
        title: videoData.title,
        artist: videoData.channelTitle,
        duration: 0, // Can parse duration later if needed
        thumbnail: videoData.thumbnail,
        addedBy: userId,
      });
    } catch (error) {
      // Fallback to basic info if API fails
      addTrackMutation.mutate({
        youtubeId: videoId,
        title: "YouTube Video",
        artist: "Unknown",
        duration: 0,
        thumbnail: `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`,
        addedBy: userId,
      });
    }
  };

  const handleAddTrack = (result: YouTubeSearchResult) => {
    addTrackMutation.mutate({
      youtubeId: result.id.videoId,
      title: result.snippet.title,
      artist: result.snippet.channelTitle,
      duration: 0, // YouTube API doesn't provide duration in search results
      thumbnail: result.snippet.thumbnails.medium.url,
      addedBy: userId,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-dark-surface border-dark-elevated text-text-primary max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">Add Music</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search Input */}
          <div className="relative">
            <Input
              placeholder="Search YouTube..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary pl-12"
            />
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-4 w-4 text-text-secondary" />
          </div>

          {/* Quick Actions */}
          <div className="flex space-x-2">
            <div className="flex-1 space-y-2">
              <Input
                placeholder="Paste YouTube URL..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary"
              />
              <Button
                onClick={handleAddFromUrl}
                disabled={!urlInput.trim() || addTrackMutation.isPending}
                className="w-full bg-dark-elevated hover:bg-dark-bg text-text-primary"
              >
                <Link className="h-4 w-4 mr-2" />
                Add URL
              </Button>
            </div>
          </div>

          {/* Search Results */}
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {isSearching ? (
              <div className="text-center py-4 text-text-secondary">
                <Search className="h-6 w-6 mx-auto mb-2 animate-spin" />
                <p>Searching...</p>
              </div>
            ) : searchResults?.items && searchResults.items.length > 0 ? (
              searchResults.items.map((result: YouTubeSearchResult) => (
                <div
                  key={result.id.videoId}
                  className="flex items-center space-x-3 p-3 bg-dark-elevated rounded-lg hover:bg-dark-bg transition-colors"
                >
                  <img
                    src={result.snippet.thumbnails.medium.url}
                    alt={result.snippet.title}
                    className="w-12 h-12 rounded object-cover"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-text-primary truncate text-sm">
                      {result.snippet.title}
                    </p>
                    <p className="text-xs text-text-secondary truncate">
                      {result.snippet.channelTitle}
                    </p>
                  </div>
                  <Button
                    onClick={() => handleAddTrack(result)}
                    disabled={addTrackMutation.isPending}
                    size="sm"
                    className="bg-spotify-green hover:bg-green-500 text-dark-bg"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              ))
            ) : searchQuery.length > 0 ? (
              <div className="text-center py-4 text-text-secondary">
                <p>No results found</p>
              </div>
            ) : (
              <div className="text-center py-8 text-text-secondary">
                <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Search for music to add to the queue</p>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

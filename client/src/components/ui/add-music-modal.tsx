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
      <DialogContent className="bg-dark-surface border-dark-elevated text-text-primary max-w-lg mx-4 max-h-[85vh] sm:max-h-[90vh] overflow-hidden">
        <DialogHeader className="pb-4">
          <DialogTitle className="text-xl font-semibold text-center">Add Music</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 overflow-y-auto flex-1 min-h-0">
          {/* Search Input */}
          <div className="relative">
            <Input
              placeholder="Search YouTube..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary pl-12 h-12 text-base"
            />
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-text-secondary" />
          </div>

          {/* URL Input Section */}
          <div className="space-y-3">
            <div className="text-sm font-medium text-text-secondary">Or paste a YouTube URL</div>
            <div className="space-y-3">
              <Input
                placeholder="https://www.youtube.com/watch?v=..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary h-12 text-base"
              />
              <Button
                onClick={handleAddFromUrl}
                disabled={!urlInput.trim() || addTrackMutation.isPending}
                className="w-full bg-spotify-green hover:bg-green-500 text-dark-bg h-12 text-base font-medium"
              >
                <Link className="h-5 w-5 mr-2" />
                Add from URL
              </Button>
            </div>
          </div>

          {/* Search Results */}
          <div className="space-y-1">
            {searchQuery.length > 0 && (
              <div className="text-sm font-medium text-text-secondary mb-3">
                Search Results
              </div>
            )}
            
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {isSearching ? (
                <div className="text-center py-8 text-text-secondary">
                  <Search className="h-8 w-8 mx-auto mb-3 animate-spin" />
                  <p className="text-base">Searching...</p>
                </div>
              ) : searchResults?.items && searchResults.items.length > 0 ? (
                searchResults.items.map((result: YouTubeSearchResult) => (
                  <div
                    key={result.id.videoId}
                    className="flex items-center space-x-4 p-4 bg-dark-elevated rounded-xl hover:bg-dark-bg transition-colors cursor-pointer group active:scale-[0.98]"
                    onClick={() => handleAddTrack(result)}
                  >
                    <img
                      src={result.snippet.thumbnails.medium.url}
                      alt={result.snippet.title}
                      className="w-16 h-16 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-text-primary truncate text-base mb-1 group-hover:text-spotify-green transition-colors">
                        {result.snippet.title}
                      </p>
                      <p className="text-text-secondary text-sm truncate">
                        {result.snippet.channelTitle}
                      </p>
                    </div>
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddTrack(result);
                      }}
                      disabled={addTrackMutation.isPending}
                      size="sm"
                      className="bg-spotify-green hover:bg-green-500 text-dark-bg shrink-0 h-10 w-10 rounded-full p-0"
                    >
                      <Plus className="h-5 w-5" />
                    </Button>
                  </div>
                ))
              ) : searchQuery.length > 0 ? (
                <div className="text-center py-8 text-text-secondary">
                  <p className="text-base">No results found</p>
                  <p className="text-sm mt-2">Try different search terms</p>
                </div>
              ) : (
                <div className="text-center py-8 text-text-secondary">
                  <Search className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p className="text-base mb-2">Search for music</p>
                  <p className="text-sm">Find your favorite songs on YouTube</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

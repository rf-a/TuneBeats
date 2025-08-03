import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { Track } from "@shared/schema";

interface QueueItemProps {
  track: Track;
  addedBy: string;
  isCurrentUser: boolean;
  onRemove: () => void;
}

export function QueueItem({ track, addedBy, isCurrentUser, onRemove }: QueueItemProps) {
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex items-center space-x-3 p-3 bg-dark-surface rounded-xl hover:bg-dark-elevated transition-colors">
      <img
        src={track.thumbnail}
        alt={track.title}
        className="w-12 h-12 rounded-lg object-cover"
      />
      <div className="flex-1 min-w-0">
        <p className="font-medium text-text-primary truncate">{track.title}</p>
        <p className="text-sm text-text-secondary truncate">{track.artist}</p>
      </div>
      <div className="text-right">
        <p className="text-xs text-text-secondary">{formatDuration(track.duration)}</p>
        <p className={`text-xs ${isCurrentUser ? 'text-spotify-green' : 'text-accent-red'}`}>
          by {isCurrentUser ? 'You' : addedBy}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={onRemove}
        className="p-2 hover:bg-dark-bg rounded-full"
      >
        <X className="h-3 w-3 text-text-secondary" />
      </Button>
    </div>
  );
}

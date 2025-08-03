import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Share, Settings, LogOut } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Room } from "@shared/schema";

interface RoomOptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  room: Room;
  onLeaveRoom: () => void;
}

export function RoomOptionsModal({ isOpen, onClose, room, onLeaveRoom }: RoomOptionsModalProps) {
  const { toast } = useToast();

  const handleShareRoom = async () => {
    const shareText = `Join my music room on SyncBeats!\nRoom Code: ${room.code}\n\n${window.location.origin}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my SyncBeats room',
          text: shareText,
        });
      } catch (error) {
        // User cancelled or error occurred
      }
    } else if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareText);
        toast({
          title: "Copied to clipboard",
          description: "Room code and link copied to clipboard",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to copy to clipboard",
          variant: "destructive",
        });
      }
    }
    onClose();
  };

  const handleLeaveRoom = () => {
    localStorage.removeItem("userId");
    localStorage.removeItem("username");
    localStorage.removeItem("roomId");
    localStorage.removeItem("roomCode");
    onLeaveRoom();
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-dark-surface border-dark-elevated text-text-primary max-w-xs">
        <div className="space-y-2">
          <Button
            onClick={handleShareRoom}
            className="w-full flex items-center justify-start space-x-3 px-3 py-3 hover:bg-dark-elevated rounded-lg transition-colors bg-transparent"
          >
            <Share className="h-4 w-4 text-text-secondary" />
            <span>Share Room</span>
          </Button>
          
          <Button
            className="w-full flex items-center justify-start space-x-3 px-3 py-3 hover:bg-dark-elevated rounded-lg transition-colors bg-transparent"
          >
            <Settings className="h-4 w-4 text-text-secondary" />
            <span>Room Settings</span>
          </Button>
          
          <div className="border-t border-dark-elevated my-2" />
          
          <Button
            onClick={handleLeaveRoom}
            className="w-full flex items-center justify-start space-x-3 px-3 py-3 hover:bg-red-600 rounded-lg transition-colors bg-transparent text-red-400 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Leave Room</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Music, Users, Plus, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Home() {
  const [, setLocation] = useLocation();
  const [roomName, setRoomName] = useState("");
  const [creatorUsername, setCreatorUsername] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [username, setUsername] = useState("");
  const { toast } = useToast();

  const createRoomMutation = useMutation({
    mutationFn: async ({ name, username }: { name: string; username: string }) => {
      // First create the room
      const roomRes = await apiRequest("POST", "/api/rooms", { name });
      const room = await roomRes.json();
      
      // Then join the room as the creator
      const joinRes = await apiRequest("POST", `/api/rooms/${room.code}/join`, { username });
      const joinData = await joinRes.json();
      
      return { room, user: joinData.user };
    },
    onSuccess: ({ room, user }) => {
      localStorage.setItem("userId", user.id);
      localStorage.setItem("username", user.username);
      localStorage.setItem("roomId", room.id);
      localStorage.setItem("roomCode", room.code);
      setLocation(`/room/${room.id}`);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create room. Please try again.",
        variant: "destructive",
      });
    },
  });

  const joinRoomMutation = useMutation({
    mutationFn: async ({ code, username }: { code: string; username: string }) => {
      const res = await apiRequest("POST", `/api/rooms/${code}/join`, { username });
      return res.json();
    },
    onSuccess: ({ user, room }) => {
      localStorage.setItem("userId", user.id);
      localStorage.setItem("username", user.username);
      localStorage.setItem("roomId", room.id);
      localStorage.setItem("roomCode", room.code);
      setLocation(`/room/${room.id}`);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to join room. Please check the room code and try again.",
        variant: "destructive",
      });
    },
  });

  const handleCreateRoom = () => {
    if (!roomName.trim() || !creatorUsername.trim()) {
      toast({
        title: "Error",
        description: "Please enter both room name and your username.",
        variant: "destructive",
      });
      return;
    }
    createRoomMutation.mutate({ name: roomName.trim(), username: creatorUsername.trim() });
  };

  const handleJoinRoom = () => {
    if (!roomCode.trim() || !username.trim()) {
      toast({
        title: "Error",
        description: "Please enter both room code and username.",
        variant: "destructive",
      });
      return;
    }
    joinRoomMutation.mutate({ code: roomCode.trim().toUpperCase(), username: username.trim() });
  };

  return (
    <div className="min-h-screen bg-dark-bg flex flex-col">
      {/* Header */}
      <header className="bg-dark-surface px-4 py-6 text-center border-b border-dark-elevated">
        <div className="flex items-center justify-center space-x-3 mb-2">
          <div className="w-12 h-12 bg-spotify-green rounded-full flex items-center justify-center">
            <Music className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-bold text-text-primary">SyncBeats</h1>
        </div>
        <p className="text-text-secondary">Listen to YouTube music together in real-time</p>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-8 space-y-8">
        {/* Create Room */}
        <Card className="bg-dark-surface border-dark-elevated">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-text-primary">
              <Plus className="h-5 w-5 text-spotify-green" />
              <span>Create Room</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Enter room name..."
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary"
              maxLength={50}
            />
            <Input
              placeholder="Enter your username..."
              value={creatorUsername}
              onChange={(e) => setCreatorUsername(e.target.value)}
              className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary"
              maxLength={20}
            />
            <Button
              onClick={handleCreateRoom}
              disabled={createRoomMutation.isPending}
              className="w-full bg-spotify-green hover:bg-green-500 text-dark-bg font-semibold"
            >
              {createRoomMutation.isPending ? "Creating..." : "Create Room"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {/* Join Room */}
        <Card className="bg-dark-surface border-dark-elevated">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-text-primary">
              <Users className="h-5 w-5 text-spotify-green" />
              <span>Join Room</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Enter room code..."
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary"
              maxLength={6}
            />
            <Input
              placeholder="Enter your username..."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="bg-dark-elevated border-dark-elevated text-text-primary placeholder-text-secondary"
              maxLength={20}
            />
            <Button
              onClick={handleJoinRoom}
              disabled={joinRoomMutation.isPending}
              className="w-full bg-accent-red hover:bg-red-500 text-white font-semibold"
            >
              {joinRoomMutation.isPending ? "Joining..." : "Join Room"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {/* Features */}
        <div className="grid grid-cols-1 gap-4 pt-4">
          <div className="text-center space-y-2">
            <h3 className="text-lg font-semibold text-text-primary">Features</h3>
            <div className="grid grid-cols-2 gap-4 text-sm text-text-secondary">
              <div className="space-y-1">
                <p>• Real-time sync</p>
                <p>• Collaborative queue</p>
              </div>
              <div className="space-y-1">
                <p>• Background playback</p>
                <p>• Mobile optimized</p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-4 py-4 text-center text-text-secondary text-sm border-t border-dark-elevated">
        <p>Listen together, anywhere, anytime</p>
      </footer>
    </div>
  );
}

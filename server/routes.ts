import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertRoomSchema, insertUserSchema, insertTrackSchema, type WebSocketMessage, type RoomInfo } from "@shared/schema";
import { randomBytes } from "crypto";

interface ExtendedWebSocket extends WebSocket {
  userId?: string;
  roomId?: string;
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);
  
  // WebSocket server for real-time synchronization
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  const connectedClients = new Map<string, ExtendedWebSocket>();

  // Generate unique room code
  function generateRoomCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  // Broadcast to all users in a room
  function broadcastToRoom(roomId: string, message: WebSocketMessage, excludeUserId?: string) {
    for (const [userId, ws] of Array.from(connectedClients.entries())) {
      if (ws.roomId === roomId && ws.readyState === WebSocket.OPEN && userId !== excludeUserId) {
        ws.send(JSON.stringify(message));
      }
    }
  }

  // API Routes
  
  // Create a new room
  app.post("/api/rooms", async (req, res) => {
    try {
      const { name } = insertRoomSchema.parse(req.body);
      let code = generateRoomCode();
      
      // Ensure unique code
      while (await storage.getRoomByCode(code)) {
        code = generateRoomCode();
      }
      
      const room = await storage.createRoom({ name, code });
      
      // Create initial room state
      await storage.createRoomState({
        roomId: room.id,
        currentTrackId: null,
        isPlaying: false,
        currentTime: 0,
      });
      
      res.json(room);
    } catch (error) {
      console.error('Room creation error:', error);
      res.status(400).json({ message: "Invalid room data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Join a room
  app.post("/api/rooms/:code/join", async (req, res) => {
    try {
      const { code } = req.params;
      const { username } = insertUserSchema.parse(req.body);
      
      const room = await storage.getRoomByCode(code);
      if (!room) {
        return res.status(404).json({ message: "Room not found" });
      }
      
      const user = await storage.createUser({ username, roomId: room.id });
      await storage.updateRoomActivity(room.id);
      
      res.json({ user, room });
    } catch (error) {
      res.status(400).json({ message: "Invalid user data" });
    }
  });

  // Get room info
  app.get("/api/rooms/:roomId", async (req, res) => {
    try {
      const { roomId } = req.params;
      
      const room = await storage.getRoomById(roomId);
      if (!room) {
        return res.status(404).json({ message: "Room not found" });
      }
      
      const users = await storage.getUsersByRoomId(roomId);
      const tracks = await storage.getTracksByRoomId(roomId);
      const roomState = await storage.getRoomState(roomId);
      
      const currentTrack = roomState?.currentTrackId 
        ? tracks.find(t => t.id === roomState.currentTrackId) || null
        : null;
      
      const roomInfo: RoomInfo = {
        room,
        users,
        playbackState: {
          isPlaying: roomState?.isPlaying || false,
          currentTime: roomState?.currentTime || 0,
          currentTrack,
          queue: tracks,
        },
      };
      
      await storage.updateRoomActivity(roomId);
      res.json(roomInfo);
    } catch (error) {
      res.status(500).json({ message: "Failed to get room info" });
    }
  });

  // Add track to queue
  app.post("/api/rooms/:roomId/tracks", async (req, res) => {
    try {
      const { roomId } = req.params;
      const trackData = insertTrackSchema.parse(req.body);
      
      const room = await storage.getRoomById(roomId);
      if (!room) {
        return res.status(404).json({ message: "Room not found" });
      }
      
      const track = await storage.addTrack({ ...trackData, roomId });
      await storage.updateRoomActivity(roomId);
      
      // Check if this is the first track in the queue - if so, start playing it automatically
      const roomTracks = await storage.getTracksByRoomId(roomId);
      if (roomTracks.length === 1) {
        // This is the first track, set it as current and start playing
        await storage.updateRoomState(roomId, {
          currentTrackId: track.id,
          isPlaying: true,
          currentTime: 0,
        });
        
        // Broadcast track started to all users in room
        broadcastToRoom(roomId, {
          type: 'track_started',
          payload: {
            track: track,
            isPlaying: true,
            currentTime: 0,
          },
        });
      } else {
        // Broadcast new track to all users in room
        broadcastToRoom(roomId, {
          type: 'track_added',
          payload: track,
        });
      }
      
      res.json(track);
    } catch (error) {
      res.status(400).json({ message: "Invalid track data" });
    }
  });

  // Remove track from queue
  app.delete("/api/rooms/:roomId/tracks/:trackId", async (req, res) => {
    try {
      const { roomId, trackId } = req.params;
      
      await storage.removeTrack(trackId);
      await storage.updateRoomActivity(roomId);
      
      // Broadcast track removal to all users in room
      broadcastToRoom(roomId, {
        type: 'track_removed',
        payload: { trackId },
      });
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to remove track" });
    }
  });

  // Update playback state
  app.post("/api/rooms/:roomId/playback", async (req, res) => {
    try {
      const { roomId } = req.params;
      const { isPlaying, currentTime, currentTrackId } = req.body;
      
      const roomState = await storage.updateRoomState(roomId, {
        isPlaying,
        currentTime,
        currentTrackId,
      });
      
      await storage.updateRoomActivity(roomId);
      
      // Broadcast playback state to all users in room
      broadcastToRoom(roomId, {
        type: 'playback_updated',
        payload: {
          isPlaying: roomState.isPlaying,
          currentTime: roomState.currentTime,
          currentTrackId: roomState.currentTrackId,
        },
      });
      
      res.json(roomState);
    } catch (error) {
      res.status(500).json({ message: "Failed to update playback state" });
    }
  });

  // Get YouTube video details
  app.get("/api/youtube/video/:videoId", async (req, res) => {
    try {
      const { videoId } = req.params;
      
      const apiKey = process.env.YOUTUBE_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ message: "YouTube API key not configured" });
      }
      
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${videoId}&key=${apiKey}`
      );
      
      if (!response.ok) {
        throw new Error('YouTube API request failed');
      }
      
      const data = await response.json();
      if (data.items && data.items.length > 0) {
        const video = data.items[0];
        res.json({
          id: video.id,
          title: video.snippet.title,
          channelTitle: video.snippet.channelTitle,
          thumbnail: video.snippet.thumbnails.medium.url,
          duration: video.contentDetails.duration,
        });
      } else {
        res.status(404).json({ message: "Video not found" });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to get video details" });
    }
  });

  // YouTube search proxy (to avoid CORS issues)
  app.get("/api/youtube/search/:query", async (req, res) => {
    try {
      const { query } = req.params;
      if (!query) {
        return res.status(400).json({ message: "Query parameter required" });
      }
      
      const apiKey = process.env.YOUTUBE_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ message: "YouTube API key not configured" });
      }
      
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=10&q=${encodeURIComponent(query)}&key=${apiKey}`
      );
      
      if (!response.ok) {
        throw new Error('YouTube API request failed');
      }
      
      const data = await response.json();
      res.json(data);
    } catch (error) {
      res.status(500).json({ message: "YouTube search failed" });
    }
  });

  // WebSocket connection handling
  wss.on('connection', (ws: ExtendedWebSocket, req) => {
    console.log('New WebSocket connection');
    
    ws.on('message', async (data) => {
      try {
        const message: WebSocketMessage = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'join_room':
            const { userId, roomId } = message.payload;
            ws.userId = userId;
            ws.roomId = roomId;
            connectedClients.set(userId, ws);
            
            await storage.updateUserSocket(userId, 'connected');
            
            // Broadcast user joined to room
            broadcastToRoom(roomId, {
              type: 'user_joined',
              payload: { userId },
            }, userId);
            break;
            
          case 'playback_control':
            if (ws.roomId) {
              const { action, currentTime, trackId } = message.payload;
              
              let updateData: any = { currentTime };
              
              switch (action) {
                case 'play':
                  updateData.isPlaying = true;
                  break;
                case 'pause':
                  updateData.isPlaying = false;
                  break;
                case 'seek':
                  // currentTime already included
                  break;
                case 'next':
                case 'previous':
                  if (trackId) {
                    updateData.currentTrackId = trackId;
                    updateData.currentTime = 0;
                    updateData.isPlaying = true; // Auto-play next/previous track
                  }
                  break;
              }
              
              await storage.updateRoomState(ws.roomId, updateData);
              await storage.updateRoomActivity(ws.roomId);
              
              // Broadcast to all other users in room
              broadcastToRoom(ws.roomId, {
                type: 'playback_sync',
                payload: { action, ...updateData },
              }, ws.userId);
            }
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });
    
    ws.on('close', async () => {
      console.log('WebSocket connection closed');
      if (ws.userId) {
        connectedClients.delete(ws.userId);
        await storage.updateUserSocket(ws.userId, null);
        await storage.updateUserOnlineStatus(ws.userId, false);
        
        if (ws.roomId) {
          broadcastToRoom(ws.roomId, {
            type: 'user_left',
            payload: { userId: ws.userId },
          }, ws.userId);
        }
      }
    });
  });

  return httpServer;
}

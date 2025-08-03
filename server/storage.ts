import { type Room, type InsertRoom, type User, type InsertUser, type Track, type InsertTrack, type RoomState, type InsertRoomState } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Room operations
  createRoom(room: InsertRoom & { code: string }): Promise<Room>;
  getRoomByCode(code: string): Promise<Room | undefined>;
  getRoomById(id: string): Promise<Room | undefined>;
  updateRoomActivity(roomId: string): Promise<void>;
  deleteInactiveRooms(): Promise<void>;
  
  // User operations
  createUser(user: InsertUser): Promise<User>;
  getUserById(id: string): Promise<User | undefined>;
  getUsersByRoomId(roomId: string): Promise<User[]>;
  updateUserSocket(userId: string, socketId: string | null): Promise<void>;
  updateUserOnlineStatus(userId: string, isOnline: boolean): Promise<void>;
  removeUser(userId: string): Promise<void>;
  
  // Track operations
  addTrack(track: InsertTrack & { roomId: string }): Promise<Track>;
  getTracksByRoomId(roomId: string): Promise<Track[]>;
  removeTrack(trackId: string): Promise<void>;
  reorderTracks(roomId: string, trackIds: string[]): Promise<void>;
  
  // Room state operations
  getRoomState(roomId: string): Promise<RoomState | undefined>;
  updateRoomState(roomId: string, state: Partial<InsertRoomState>): Promise<RoomState>;
  createRoomState(state: InsertRoomState): Promise<RoomState>;
}

export class MemStorage implements IStorage {
  private rooms: Map<string, Room> = new Map();
  private users: Map<string, User> = new Map();
  private tracks: Map<string, Track> = new Map();
  private roomStates: Map<string, RoomState> = new Map();

  async createRoom(insertRoom: InsertRoom & { code: string }): Promise<Room> {
    const id = randomUUID();
    const room: Room = {
      ...insertRoom,
      id,
      createdAt: new Date(),
      lastActivity: new Date(),
      isActive: true,
    };
    this.rooms.set(id, room);
    return room;
  }

  async getRoomByCode(code: string): Promise<Room | undefined> {
    return Array.from(this.rooms.values()).find(room => room.code === code && room.isActive);
  }

  async getRoomById(id: string): Promise<Room | undefined> {
    const room = this.rooms.get(id);
    return room?.isActive ? room : undefined;
  }

  async updateRoomActivity(roomId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (room) {
      room.lastActivity = new Date();
      this.rooms.set(roomId, room);
    }
  }

  async deleteInactiveRooms(): Promise<void> {
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    
    for (const [id, room] of Array.from(this.rooms.entries())) {
      if (room.lastActivity < fifteenMinutesAgo) {
        // Mark room as inactive and clean up related data
        room.isActive = false;
        this.rooms.set(id, room);
        
        // Remove users from room
        for (const [userId, user] of Array.from(this.users.entries())) {
          if (user.roomId === id) {
            this.users.delete(userId);
          }
        }
        
        // Remove tracks from room
        for (const [trackId, track] of Array.from(this.tracks.entries())) {
          if (track.roomId === id) {
            this.tracks.delete(trackId);
          }
        }
        
        // Remove room state
        this.roomStates.delete(id);
      }
    }
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      id,
      username: insertUser.username,
      roomId: insertUser.roomId || null,
      joinedAt: new Date(),
      isOnline: true,
      socketId: null,
    };
    this.users.set(id, user);
    return user;
  }

  async getUserById(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUsersByRoomId(roomId: string): Promise<User[]> {
    return Array.from(this.users.values()).filter(user => user.roomId === roomId && user.isOnline);
  }

  async updateUserSocket(userId: string, socketId: string | null): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.socketId = socketId;
      this.users.set(userId, user);
    }
  }

  async updateUserOnlineStatus(userId: string, isOnline: boolean): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.isOnline = isOnline;
      this.users.set(userId, user);
    }
  }

  async removeUser(userId: string): Promise<void> {
    this.users.delete(userId);
  }

  async addTrack(insertTrack: InsertTrack & { roomId: string }): Promise<Track> {
    const id = randomUUID();
    const roomTracks = Array.from(this.tracks.values()).filter(t => t.roomId === insertTrack.roomId);
    const position = roomTracks.length;
    
    const track: Track = {
      id,
      roomId: insertTrack.roomId,
      youtubeId: insertTrack.youtubeId,
      title: insertTrack.title,
      artist: insertTrack.artist,
      duration: insertTrack.duration,
      thumbnail: insertTrack.thumbnail,
      addedBy: insertTrack.addedBy,
      addedAt: new Date(),
      position,
    };
    this.tracks.set(id, track);
    return track;
  }

  async getTracksByRoomId(roomId: string): Promise<Track[]> {
    return Array.from(this.tracks.values())
      .filter(track => track.roomId === roomId)
      .sort((a, b) => a.position - b.position);
  }

  async removeTrack(trackId: string): Promise<void> {
    const track = this.tracks.get(trackId);
    if (track) {
      this.tracks.delete(trackId);
      
      // Reorder remaining tracks
      const roomTracks = Array.from(this.tracks.values())
        .filter(t => t.roomId === track.roomId && t.position > track.position)
        .sort((a, b) => a.position - b.position);
        
      roomTracks.forEach((t, index) => {
        t.position = track.position + index;
        this.tracks.set(t.id, t);
      });
    }
  }

  async reorderTracks(roomId: string, trackIds: string[]): Promise<void> {
    trackIds.forEach((trackId, index) => {
      const track = this.tracks.get(trackId);
      if (track && track.roomId === roomId) {
        track.position = index;
        this.tracks.set(trackId, track);
      }
    });
  }

  async getRoomState(roomId: string): Promise<RoomState | undefined> {
    return this.roomStates.get(roomId);
  }

  async updateRoomState(roomId: string, state: Partial<InsertRoomState>): Promise<RoomState> {
    const existing = this.roomStates.get(roomId);
    const updated: RoomState = {
      id: existing?.id || randomUUID(),
      roomId,
      currentTrackId: state.currentTrackId ?? existing?.currentTrackId ?? null,
      isPlaying: state.isPlaying ?? existing?.isPlaying ?? false,
      currentTime: state.currentTime ?? existing?.currentTime ?? 0,
      lastUpdated: new Date(),
    };
    this.roomStates.set(roomId, updated);
    return updated;
  }

  async createRoomState(insertState: InsertRoomState): Promise<RoomState> {
    const id = randomUUID();
    const state: RoomState = {
      id,
      roomId: insertState.roomId,
      currentTrackId: insertState.currentTrackId || null,
      isPlaying: insertState.isPlaying || false,
      currentTime: insertState.currentTime || 0,
      lastUpdated: new Date(),
    };
    this.roomStates.set(insertState.roomId, state);
    return state;
  }
}

export const storage = new MemStorage();

// Clean up inactive rooms every 5 minutes
setInterval(async () => {
  await storage.deleteInactiveRooms();
}, 5 * 60 * 1000);

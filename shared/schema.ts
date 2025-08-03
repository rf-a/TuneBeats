import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const rooms = pgTable("rooms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: varchar("code", { length: 6 }).notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastActivity: timestamp("last_activity").defaultNow().notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull(),
  roomId: varchar("room_id").references(() => rooms.id),
  socketId: text("socket_id"),
  isOnline: boolean("is_online").default(true).notNull(),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
});

export const tracks = pgTable("tracks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  youtubeId: text("youtube_id").notNull(),
  title: text("title").notNull(),
  artist: text("artist").notNull(),
  duration: integer("duration").notNull(), // in seconds
  thumbnail: text("thumbnail").notNull(),
  roomId: varchar("room_id").references(() => rooms.id).notNull(),
  addedBy: varchar("added_by").references(() => users.id).notNull(),
  addedAt: timestamp("added_at").defaultNow().notNull(),
  position: integer("position").notNull(),
});

export const roomState = pgTable("room_state", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roomId: varchar("room_id").references(() => rooms.id).notNull().unique(),
  currentTrackId: varchar("current_track_id").references(() => tracks.id),
  isPlaying: boolean("is_playing").default(false).notNull(),
  currentTime: integer("current_time").default(0).notNull(), // in seconds
  lastUpdated: timestamp("last_updated").defaultNow().notNull(),
});

export const insertRoomSchema = createInsertSchema(rooms).omit({
  id: true,
  code: true,
  createdAt: true,
  lastActivity: true,
  isActive: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  joinedAt: true,
  isOnline: true,
  socketId: true,
});

export const insertTrackSchema = createInsertSchema(tracks).omit({
  id: true,
  addedAt: true,
  position: true,
  roomId: true,
});

export const insertRoomStateSchema = createInsertSchema(roomState).omit({
  id: true,
  lastUpdated: true,
});

export type Room = typeof rooms.$inferSelect;
export type InsertRoom = z.infer<typeof insertRoomSchema>;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Track = typeof tracks.$inferSelect;
export type InsertTrack = z.infer<typeof insertTrackSchema>;
export type RoomState = typeof roomState.$inferSelect;
export type InsertRoomState = z.infer<typeof insertRoomStateSchema>;

// WebSocket message types
export interface WebSocketMessage {
  type: string;
  payload: any;
}

export interface PlaybackState {
  isPlaying: boolean;
  currentTime: number;
  currentTrack: Track | null;
  queue: Track[];
}

export interface RoomInfo {
  room: Room;
  users: User[];
  playbackState: PlaybackState;
}

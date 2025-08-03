# Overview

SyncBeats is a real-time collaborative music listening application that allows users to create rooms and listen to YouTube music together. Users can join rooms with a simple room code, add tracks to a shared queue, and enjoy synchronized playback across all connected devices. The application features real-time synchronization using WebSockets, a modern React frontend with Tailwind CSS styling, and a Node.js Express backend with PostgreSQL database storage.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **React with TypeScript**: Modern React application using functional components and hooks
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack React Query for server state management and caching
- **UI Framework**: Radix UI components with shadcn/ui styling system for consistent, accessible interface
- **Styling**: Tailwind CSS with custom dark theme variables matching a Spotify-like design
- **Build Tool**: Vite for fast development and optimized production builds
- **PWA Support**: Progressive Web App features with service worker, manifest, and offline capabilities

## Backend Architecture
- **Express.js**: RESTful API server with TypeScript
- **WebSocket Integration**: Real-time synchronization using ws library for live music playback coordination
- **Storage Layer**: Abstracted storage interface supporting both in-memory (development) and PostgreSQL (production)
- **Session Management**: User sessions managed through WebSocket connections with room-based organization

## Database Design
- **PostgreSQL with Drizzle ORM**: Type-safe database interactions with schema validation
- **Core Tables**:
  - `rooms`: Room metadata with unique codes and activity tracking
  - `users`: User information with room associations and online status
  - `tracks`: YouTube track metadata with queue positioning
  - `room_state`: Real-time playback state including current track and timing
- **Schema Validation**: Zod schemas for runtime type checking and API validation

## Real-time Synchronization
- **WebSocket Architecture**: Bidirectional communication for instant music synchronization
- **Room-based Broadcasting**: Messages scoped to specific rooms to prevent cross-room interference
- **State Management**: Centralized playback state with conflict resolution for play/pause/seek operations
- **Connection Management**: Automatic reconnection handling with exponential backoff

## YouTube Integration
- **YouTube IFrame API**: Embedded player for music playback with hidden controls
- **Video Information Extraction**: URL parsing and metadata retrieval for track information
- **Thumbnail Generation**: Automatic thumbnail URL generation for visual track representation
- **Duration Formatting**: ISO 8601 duration parsing for accurate track timing

# External Dependencies

## Core Framework Dependencies
- **@tanstack/react-query**: Server state management and caching
- **wouter**: Lightweight React router
- **drizzle-orm**: Type-safe PostgreSQL ORM
- **@neondatabase/serverless**: Serverless PostgreSQL driver

## UI and Styling
- **@radix-ui/***: Comprehensive accessible component primitives
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Component variant management
- **lucide-react**: Modern icon library

## Real-time Communication
- **ws**: WebSocket server implementation
- **connect-pg-simple**: PostgreSQL session store

## Development and Build
- **vite**: Fast build tool and development server
- **typescript**: Type safety and enhanced development experience
- **esbuild**: Fast JavaScript bundler for production builds

## YouTube API
- **YouTube IFrame API**: Embedded video player functionality
- **YouTube Data API**: Video metadata and search capabilities (implied for search functionality)

## Database
- **PostgreSQL**: Primary database for persistent storage
- **Neon Database**: Serverless PostgreSQL hosting platform
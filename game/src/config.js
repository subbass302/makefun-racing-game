// Tuning constants for the pseudo-3D road, the cars and the race format,
// plus the colour palette each lap is rendered with (day -> golden -> dusk).

export const SEG_LEN = 200;              // world length of one road segment
export const RUMBLE = 3;                 // segments per rumble-strip colour band
export const ROAD_W = 2000;              // road half-width in world units
export const LANES = 3;
export const CAM_H = 1000;               // camera height above the road
export const FOV = 100;
export const CAM_DEPTH = 1 / Math.tan((FOV / 2) * Math.PI / 180);
export const PLAYER_Z = CAM_H * CAM_DEPTH; // camera-to-player distance
export const DRAW_DIST = 220;            // segments drawn ahead
export const FOG_DENSITY = 2.3;
export const CENTRIFUGAL = 0.31;         // how hard curves push the car outward

export const MAX_SPEED = SEG_LEN * 60;   // 12000 world units per second
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKING = -MAX_SPEED * 0.95;
export const DECEL = -MAX_SPEED / 6;     // coasting drag
export const OFFROAD_DECEL = -MAX_SPEED / 1.05;
export const OFFROAD_LIMIT = MAX_SPEED / 4;
export const PLAYER_W = 0.58;            // car width in road units (road surface is [-1, 1])
export const CAR_W = 0.58;
export const TOP_KMH = 320;              // speedometer reading at MAX_SPEED

export const STEP = 1 / 60;              // fixed physics timestep
export const RACE_LAPS = 3;
export const RACER_COUNT = 16;
export const PLAYER_GRID_SLOT = 10;      // 0-based: the player starts 11th
export const RACE_TIME_CAP = 420;        // safety DNF cap, seconds

export const PALETTES = [
  { name: 'Day',    sky: ['#2f9be8', '#7ec8f7', '#e3f4ff'], sun: '#fff3b0', fog: '#cfe9f7',
    grassL: '#5dbb4a', grassD: '#52aa40', roadL: '#6d7178', roadD: '#656a71',
    rumbleL: '#f2f2f2', rumbleD: '#d23b2e', lane: '#f7f7f7',
    mountain: '#7fa8c9', hill: '#4e9a51', treeLine: '#2f7d3a', cloud: 'rgba(255,255,255,.85)', star: false },
  { name: 'Golden', sky: ['#3a4a8c', '#e87a4a', '#ffd98a'], sun: '#ffb347', fog: '#f0ae7e',
    grassL: '#7aa843', grassD: '#6e993a', roadL: '#625c66', roadD: '#5a545e',
    rumbleL: '#f2e3c9', rumbleD: '#c23b2e', lane: '#ffe9c9',
    mountain: '#6b5a8c', hill: '#5d7a3a', treeLine: '#3c5a2e', cloud: 'rgba(255,214,170,.8)', star: false },
  { name: 'Dusk',   sky: ['#1d1b4b', '#7b2d8b', '#e85d75'], sun: '#ff7b6b', fog: '#8b5a8c',
    grassL: '#4a7a3f', grassD: '#416d37', roadL: '#4e4c57', roadD: '#474550',
    rumbleL: '#d9c9e8', rumbleD: '#a02c4e', lane: '#e8d9f2',
    mountain: '#3a2d5c', hill: '#33482e', treeLine: '#24351f', cloud: 'rgba(232,160,200,.55)', star: true },
  { name: 'Night',  sky: ['#050914', '#0d1b3e', '#1e3468'], sun: '#e8ecf5', fog: '#16264a',
    grassL: '#2e5a33', grassD: '#284f2c', roadL: '#3c3f49', roadD: '#363943',
    rumbleL: '#b9c4d6', rumbleD: '#7a2436', lane: '#dfe6f2',
    mountain: '#101d38', hill: '#16281c', treeLine: '#0f2013', cloud: 'rgba(160,180,220,.35)', star: true }
];

import type { Build } from './rig';

export type DemoGender = 'female' | 'male';
export const DEMO_GENDERS: readonly DemoGender[] = ['female', 'male'];

const MALE: Build = {
  scale: 1,
  thigh: [8.6, 6],
  shin: [5.6, 3.8],
  upperArm: [5.6, 4.3],
  forearm: [4.4, 3.2],
  hand: 4.3,
  neck: 4.9,
  head: 11.5,
  torsoShape: [
    [2, -7],
    [8.5, -1],
    [9, 10],
    [8.2, 24],
    [10.5, 36],
    [12.5, 44],
    [10, 52],
    [4.5, 58],
    [-4.5, 58],
    [-9.5, 54],
    [-12, 42],
    [-9, 22],
    [-12.5, 8],
    [-13.5, -1],
    [-8, -7],
  ],
  hipsShape: [
    [2, -7.6],
    [9.1, -1.4],
    [9.6, 11],
    [-12.9, 11],
    [-14.1, -1.2],
    [-8.4, -7.6],
  ],
  hair: 'fade',
  sleeve: 0.45,
  legCover: 0.4,
};

const FEMALE: Build = {
  scale: 0.94,
  thigh: [8.9, 5.6],
  shin: [5.3, 3.5],
  upperArm: [4.5, 3.4],
  forearm: [3.8, 2.8],
  hand: 3.8,
  neck: 4.2,
  head: 10.6,
  torsoShape: [
    [2, -7],
    [8.5, -1],
    [8.5, 10],
    [7, 23],
    [8.5, 33],
    [13, 40],
    [9, 49],
    [4, 56],
    [-4, 56],
    [-8, 52.5],
    [-10, 40],
    [-7.5, 23],
    [-12.5, 9],
    [-15, 0],
    [-9, -7],
  ],
  hipsShape: [
    [2, -7.6],
    [9.1, -1.4],
    [8.9, 16],
    [-8.9, 16],
    [-15.6, 0],
    [-9.6, -7.6],
  ],
  hair: 'puff',
  sleeve: 0,
  legCover: 1,
};

/** Two coach builds, so people can follow someone shaped like them. */
export const BUILDS: Record<DemoGender, Build> = { female: FEMALE, male: MALE };

/** A gradient pair (lit top → shaded bottom). */
export type Shade = readonly [top: string, bottom: string];

export type Outfit = {
  skin: Shade;
  skinFar: Shade;
  top: Shade;
  topFar: Shade;
  bottom: Shade;
  bottomFar: Shade;
  hair: string;
  features: string;
};

/** South African coaches in training kit: brand volt and coral, deep and warm skin tones. */
export const OUTFITS: Record<DemoGender, Outfit> = {
  female: {
    skin: ['#B07049', '#7E4A2C'],
    skinFar: ['#83512F', '#5E361F'],
    top: ['#FF8A65', '#E0603E'],
    topFar: ['#CC5C3D', '#A84530'],
    bottom: ['#5546A0', '#33295E'],
    bottomFar: ['#3E3478', '#261E47'],
    hair: '#1E140E',
    features: '#2A1A12',
  },
  male: {
    skin: ['#8E5937', '#5F3820'],
    skinFar: ['#68401F', '#462612'],
    top: ['#C6F432', '#93B81C'],
    topFar: ['#97B925', '#6F8A16'],
    bottom: ['#344159', '#1E2633'],
    bottomFar: ['#262F42', '#161C27'],
    hair: '#120D0A',
    features: '#1E120B',
  },
};

/** Stage, trainers and overlay colours shared by both coaches. */
export const STUDIO = {
  shoe: ['#FFFFFF', '#C9D0DA'] as Shade,
  shoeFar: ['#AEB6C2', '#7C8592'] as Shade,
  sole: '#2A2F38',
  shine: '#FFFFFF',
  muscleMain: '#FF4D2E',
  muscleSupport: '#FF9A3C',
  flag: '#FF3B3B',
  ghost: '#5BE38A',
  trail: '#7CC4FF',
  prop: '#3A404C',
  propNear: '#4F5869',
  scene: '#2B3442',
  stageCenter: '#252B36',
  stageEdge: '#12151B',
  floor: '#1A1F27',
  front: '#99A2B0',
} as const;

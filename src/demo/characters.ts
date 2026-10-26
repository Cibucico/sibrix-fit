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
  bun: false,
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
  bun: true,
};

/** Two coach builds, so people can follow someone shaped like them. */
export const BUILDS: Record<DemoGender, Build> = { female: FEMALE, male: MALE };

/** Studio palette: a sculpted, light mannequin on a dark stage; working muscles glow. */
export const STUDIO = {
  bodyTop: '#F3F5F8',
  bodyBottom: '#AEB6C2',
  farTop: '#99A2B0',
  farBottom: '#687080',
  hair: '#C3CAD4',
  shine: '#FFFFFF',
  muscleMain: '#FF4D2E',
  muscleSupport: '#FF9A3C',
  flag: '#FF3B3B',
  ghost: '#5BE38A',
  trail: '#7CC4FF',
  prop: '#3A404C',
  propNear: '#4F5869',
  mat: '#24384A',
  stageCenter: '#252B36',
  stageEdge: '#12151B',
  floor: '#1A1F27',
} as const;

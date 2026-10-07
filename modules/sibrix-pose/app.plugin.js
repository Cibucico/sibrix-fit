// Expo config plugin: downloads the MediaPipe pose model once at prebuild and
// bundles it with the app (Android asset + iOS pod resource), so pose detection
// works offline and nothing is fetched at runtime.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const https = require('https');
const path = require('path');

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
const FILE = 'pose_landmarker_lite.task';

function download(url, dest) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 0) return resolve();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) return reject(new Error(`Model download failed: HTTP ${res.statusCode}`));
        res.pipe(file);
        file.on('finish', () => file.close(resolve));
      })
      .on('error', (err) => {
        fs.rmSync(dest, { force: true });
        reject(err);
      });
  });
}

const withPoseModel = (config) => {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const assets = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'assets');
      await download(MODEL_URL, path.join(assets, FILE));
      return cfg;
    },
  ]);
  config = withDangerousMod(config, [
    'ios',
    async (cfg) => {
      await download(MODEL_URL, path.join(__dirname, 'ios', 'Models', FILE));
      return cfg;
    },
  ]);
  return config;
};

module.exports = withPoseModel;

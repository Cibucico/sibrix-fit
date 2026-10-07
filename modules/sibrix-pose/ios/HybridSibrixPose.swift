import AVFoundation
import Foundation
import MediaPipeTasksVision
import NitroModules
import QuartzCore
import VisionCamera

/// Runs MediaPipe Pose Landmarker (lite) on a VisionCamera frame, in place.
/// Only the 33 x 4 landmark numbers are returned; the image is never copied out.
class HybridSibrixPose: HybridSibrixPoseSpec {
  private(set) var lastInferenceMs: Double = 0
  private var lastTimestamp = 0

  private lazy var landmarker: PoseLandmarker? = {
    guard let path = Bundle.main.path(forResource: "pose_landmarker_lite", ofType: "task") else { return nil }
    let options = PoseLandmarkerOptions()
    options.baseOptions.modelAssetPath = path
    options.runningMode = .video
    options.numPoses = 1
    options.minPoseDetectionConfidence = 0.5
    options.minPosePresenceConfidence = 0.5
    options.minTrackingConfidence = 0.5
    return try? PoseLandmarker(options: options)
  }()

  func detect(frame: any HybridFrameSpec) throws -> [Double] {
    guard let native = frame as? any NativeFrame,
          let buffer = native.sampleBuffer,
          let landmarker else { return [] }

    let start = CACurrentMediaTime()
    // VIDEO mode needs strictly increasing timestamps.
    let timestamp = max(Int(start * 1000), lastTimestamp + 1)
    lastTimestamp = timestamp

    // Landmarks come back in the buffer's own orientation; JS rotates them upright.
    guard let image = try? MPImage(sampleBuffer: buffer, orientation: .up),
          let result = try? landmarker.detect(videoFrame: image, timestampInMilliseconds: timestamp)
    else {
      lastInferenceMs = (CACurrentMediaTime() - start) * 1000
      return []
    }
    lastInferenceMs = (CACurrentMediaTime() - start) * 1000

    guard let pose = result.landmarks.first else { return [] }
    var out = [Double]()
    out.reserveCapacity(pose.count * 4)
    for lm in pose {
      out.append(Double(lm.x))
      out.append(Double(lm.y))
      out.append(Double(lm.z))
      out.append(Double(truncating: lm.visibility ?? 0))
    }
    return out
  }
}

package com.margelo.nitro.sibrixpose

import android.os.SystemClock
import androidx.annotation.Keep
import androidx.camera.core.ExperimentalGetImage
import com.facebook.proguard.annotations.DoNotStrip
import com.google.mediapipe.framework.image.MediaImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import com.margelo.nitro.NitroModules
import com.margelo.nitro.camera.HybridFrameSpec
import com.margelo.nitro.camera.public.NativeFrame

/**
 * Runs MediaPipe Pose Landmarker (lite) on a VisionCamera frame, in place.
 * Only the 33 x 4 landmark numbers are returned; the image is never copied out.
 */
@Keep
@DoNotStrip
class HybridSibrixPose : HybridSibrixPoseSpec() {
  private var lastMs: Double = 0.0
  override val lastInferenceMs: Double
    get() = lastMs

  private val landmarker: PoseLandmarker? by lazy {
    val context = NitroModules.applicationContext ?: return@lazy null
    val options = PoseLandmarker.PoseLandmarkerOptions.builder()
      .setBaseOptions(
        BaseOptions.builder()
          .setModelAssetPath(MODEL_ASSET)
          // CPU is slower than GPU on flagships but predictable on low-end phones.
          .setDelegate(Delegate.CPU)
          .build(),
      )
      .setRunningMode(RunningMode.VIDEO)
      .setNumPoses(1)
      .setMinPoseDetectionConfidence(0.5f)
      .setMinPosePresenceConfidence(0.5f)
      .setMinTrackingConfidence(0.5f)
      .build()
    try {
      PoseLandmarker.createFromOptions(context, options)
    } catch (e: Exception) {
      null
    }
  }

  // VIDEO mode needs strictly increasing timestamps.
  private var lastTimestamp = 0L

  @androidx.annotation.OptIn(ExperimentalGetImage::class)
  override fun detect(frame: HybridFrameSpec): DoubleArray {
    val native = frame as? NativeFrame ?: return DoubleArray(0)
    val detector = landmarker ?: return DoubleArray(0)
    val mediaImage = native.image.image ?: return DoubleArray(0)

    val start = SystemClock.elapsedRealtimeNanos()
    val timestamp = maxOf(SystemClock.uptimeMillis(), lastTimestamp + 1)
    lastTimestamp = timestamp

    val mpImage = MediaImageBuilder(mediaImage).build()
    val result = try {
      detector.detectForVideo(mpImage, timestamp)
    } catch (e: Exception) {
      null
    } finally {
      mpImage.close()
    }
    lastMs = (SystemClock.elapsedRealtimeNanos() - start) / 1_000_000.0

    val pose = result?.landmarks()?.firstOrNull() ?: return DoubleArray(0)
    val out = DoubleArray(pose.size * 4)
    pose.forEachIndexed { i, lm ->
      out[i * 4] = lm.x().toDouble()
      out[i * 4 + 1] = lm.y().toDouble()
      out[i * 4 + 2] = lm.z().toDouble()
      out[i * 4 + 3] = lm.visibility().orElse(0f).toDouble()
    }
    return out
  }

  companion object {
    const val MODEL_ASSET = "pose_landmarker_lite.task"
  }
}
